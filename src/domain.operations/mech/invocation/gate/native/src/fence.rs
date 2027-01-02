//! .what = the fence of an invocation with a disk key: it writes below its own dir alone, and each write is asked of its gate
//! .why  = the kernel passes both on to every child, for good. so the two are put on together, by the process itself, right
//!   before it becomes the skill: none it starts can win back what it gave up, and none writes uncounted
#![forbid(unsafe_code)]

use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::os::fd::{AsFd, AsRawFd, OwnedFd};
use std::os::unix::fs::{MetadataExt, OpenOptionsExt};
use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::place::{box_dir, dir_at, taken_is_fine};
use crate::sys::{self, Due, MayWrite, WriteAnswer};

/// what takes no room on any disk, and any program may write
const NO_DISK: [&str; 8] = [
    "/dev/null",
    "/dev/zero",
    "/dev/full",
    "/dev/random",
    "/dev/urandom",
    "/dev/tty",
    "/dev/ptmx",
    "/dev/pts",
];
/// how long the one try per boot may take
const TRY_WAIT: Duration = Duration::from_secs(1);

pub struct Fence {
    /// the one dir that it writes in
    pub own: PathBuf,
    /// each file it was handed open. these are its invoker's
    pub handed: Vec<File>,
    /// who hears of its writes
    pub tell: OwnedFd,
}

impl Fence {
    /// put it on this process. an error where this box can't, and then no write is counted
    pub fn enter(&self) -> io::Result<()> {
        let own = OpenOptions::new()
            .read(true)
            .custom_flags(libc::O_PATH)
            .open(&self.own)?;
        let mut free = Vec::new();
        for path in NO_DISK {
            free.extend(
                OpenOptions::new()
                    .read(true)
                    .custom_flags(libc::O_PATH)
                    .open(path),
            );
        }
        let mut open_to = vec![(own.as_fd(), MayWrite::Dir)];
        for file in free.iter().chain(&self.handed) {
            open_to.push((file.as_fd(), MayWrite::File));
        }
        sys::fence_in(&open_to)?;
        sys::hand_over(&self.tell, &sys::ask_of_each_write()?)
    }
}

/// each regular file that a process has open and passes on to the program it becomes. it is open here from now on, so no new
/// file can take its number on that disk meanwhile
pub fn handed_by(pid: i32) -> Vec<File> {
    let mut all = Vec::new();
    for entry in fs::read_dir(format!("/proc/{pid}/fd"))
        .into_iter()
        .flatten()
        .flatten()
    {
        let is_file = fs::metadata(entry.path()).is_ok_and(|stat| stat.is_file());
        if !is_file || !is_passed_on(pid, &entry.file_name().to_string_lossy()) {
            continue;
        }
        all.extend(
            OpenOptions::new()
                .read(true)
                .custom_flags(libc::O_PATH)
                .open(entry.path()),
        );
    }
    all
}

fn is_passed_on(pid: i32, fd: &str) -> bool {
    let told = fs::read_to_string(format!("/proc/{pid}/fdinfo/{fd}")).unwrap_or_default();
    let flags = told
        .lines()
        .find_map(|line| line.strip_prefix("flags:"))
        .and_then(|flags| i32::from_str_radix(flags.trim(), 8).ok());
    flags.is_some_and(|flags| flags & libc::O_CLOEXEC == 0)
}

/// a kernel may take a fence and not keep it. so the first one to ask after each boot tries, and all go by what it saw
pub fn is_kept_here() -> bool {
    let Some(known) = box_dir().and_then(|dir| Some(dir.join("disk"))) else {
        return false;
    };
    if let Ok(text) = fs::read_to_string(&known) {
        return text.trim() == "kept";
    }
    let tried = try_one(&known).is_ok();
    let _ = keep(&known, if tried { "kept\n" } else { "unkept\n" });
    tried
}

fn keep(path: &Path, word: &str) -> io::Result<()> {
    let mut file = sys::file_unnamed_in(path.parent().unwrap_or(path))?;
    file.write_all(word.as_bytes())?;
    taken_is_fine(sys::name_file(&file, path))
}

/// one write that is refused, and one past the fence
fn try_one(known: &Path) -> io::Result<()> {
    let own = known.with_file_name(format!("disk.try-{}", sys::own_pid()));
    let outside = own.with_extension("outside");
    dir_at(&own)?;
    let kept = try_in(&own, &outside);
    let _ = fs::remove_dir_all(&own);
    let _ = fs::remove_file(&outside);
    kept
}

fn try_in(own: &Path, outside: &Path) -> io::Result<()> {
    let (hears, tell) = sys::socket_pair()?;
    let fence = Fence {
        own: own.to_path_buf(),
        handed: Vec::new(),
        tell,
    };
    let keep = [fence.tell.as_raw_fd()];
    let pid = sys::fork_keeping(&keep, || {
        if fence.enter().is_err() {
            return 1;
        }
        let refused = |path: &Path, error: i32| {
            let wrote = File::create(path).and_then(|mut file| file.write_all(b"."));
            wrote.is_err_and(|got| got.raw_os_error() == Some(error))
        };
        i32::from(!refused(&own.join("one"), libc::ENOSPC) || !refused(outside, libc::EACCES))
    })?;
    drop(fence);
    let asks = sys::take_handed(&hears);
    if let Some(asks) = &asks {
        sys::wait_any(&[(asks.as_raw_fd(), sys::READABLE)], Some(TRY_WAIT));
        if sys::due_on(asks) == Due::Read {
            if let Some(asked) = sys::next_write(asks) {
                sys::answer(asks, &asked, WriteAnswer::NoRoom);
            }
        }
    }
    // with no one to ask any more, a write of its own would fail, never wait
    drop(asks);
    match sys::exit_of(pid).code() {
        0 => Ok(()),
        _ => Err(io::ErrorKind::Unsupported.into()),
    }
}

/// a device and a number on it: one file, by whichever name
pub fn number_of(file: &File) -> Option<(u64, u64)> {
    let stat = file.metadata().ok()?;
    Some((stat.dev(), stat.ino()))
}

/// what the process that put on its fence hands back; none where it couldn't
pub fn asks_of(hears: &OwnedFd) -> Option<OwnedFd> {
    let asks = sys::take_handed(hears)?;
    sys::answer_on_its_core(&asks);
    Some(asks)
}
