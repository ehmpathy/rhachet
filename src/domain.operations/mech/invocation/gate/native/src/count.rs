//! .what = one count of the bytes in some dirs: a skill's own, those of a role, or those of the repo
//! .why  = many invocations fill one dir. each adds to one shared figure before its write lands, so two that both see room can't
//!   both take it. what was taken away again shows only by a scan, and that is made only once the figure says there is no room
//! .note = gates alone read it, and two may be of two versions, so a file only ever gains a field at its end
#![forbid(unsafe_code)]

use std::collections::BTreeSet;
use std::ffi::OsStr;
use std::fs::{self, File, Metadata};
use std::io::{self, Read, Write};
use std::os::fd::{AsRawFd, RawFd};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};

use crate::budgets::{Key, Limits};
use crate::cgroup::Node;
use crate::place::{lock_file_at, taken_is_fine};
use crate::sys::{self, Shared};
use crate::text::fnv64;

/// its fields, by where each stands: whole numbers of 64 bits, the lowest byte first. the first of all is its form
#[derive(Clone, Copy)]
enum Field {
    /// the bytes there are, as far as is known
    Bytes = 1,
    /// up to when a sum's rate is spent, on the clock that stops while the box sleeps, in ns
    SpentTill,
    /// the limits of a sum, as the last start had them. for a skill's own dir each invocation has its own, and none is here
    SizeLimit,
    RateLimit,
    /// a hash of the dirs that the last scan totaled; 0 where there was none
    Scanned,
    /// all that was ever written, whether it is there still or not
    Written,
    /// how many scans began
    Scans,
}
const FIELDS: usize = 8;
const FORM: u64 = 1;
/// no limit: 0 is one, of a skill that may write naught
const NONE: u64 = u64::MAX;

/// what a scan says where it made none: a peer's was there first, and there is room by it
const LOOK_AGAIN: u64 = u64::MAX;

pub struct Count {
    path: PathBuf,
    figures: Shared,
    dirs: Vec<PathBuf>,
    of_dirs: u64,
}

impl Count {
    /// the one at that path, over those dirs; made, where it isn't there
    pub fn at(path: PathBuf, dirs: Vec<PathBuf>) -> io::Result<Count> {
        let open = || File::options().read(true).write(true).open(&path);
        let file = match open() {
            Ok(file) => file,
            Err(_) => {
                let mut new = sys::file_unnamed_in(path.parent().unwrap_or(&path))?;
                let mut bytes = Vec::with_capacity(FIELDS * 8);
                for figure in [FORM, 0, 0, NONE, NONE, 0, 0, 0] {
                    bytes.extend_from_slice(&u64::to_le_bytes(figure));
                }
                new.write_all(&bytes)?;
                taken_is_fine(sys::name_file(&new, &path))?;
                open()?
            }
        };
        // one of an older gate has fewer fields. each that it lacks is 0
        let size = (FIELDS * 8) as u64;
        if file.metadata()?.len() < size {
            file.set_len(size)?;
        }
        let mut names = Vec::new();
        for dir in &dirs {
            names.extend_from_slice(dir.as_os_str().as_bytes());
            names.push(b'\n');
        }
        Ok(Count {
            path,
            figures: Shared::of(&file, FIELDS)?,
            dirs,
            of_dirs: fnv64(&names).max(1),
        })
    }

    fn read(&self, field: Field) -> u64 {
        self.figures.read(field as usize)
    }

    /// a sum's limits, as they are now: so a new one binds whoever is at work too
    pub fn keep_limits(&self, limits: &Limits) {
        for (field, key) in [
            (Field::SizeLimit, Key::DiskSize),
            (Field::RateLimit, Key::DiskRate),
        ] {
            let limit = limits.count(key).unwrap_or(NONE);
            if self.read(field) != limit {
                self.figures.put(field as usize, limit);
            }
        }
    }

    pub fn size_limit(&self) -> Option<u64> {
        Some(self.read(Field::SizeLimit)).filter(|limit| *limit != NONE)
    }

    pub fn rate_limit(&self) -> Option<u64> {
        Some(self.read(Field::RateLimit)).filter(|limit| *limit != NONE)
    }

    /// was no scan ever made of these very dirs? then no write is judged by this figure yet
    pub fn owes_scan(&self) -> bool {
        self.read(Field::Scanned) != self.of_dirs
    }

    pub fn bytes(&self) -> u64 {
        self.read(Field::Bytes)
    }

    pub fn written(&self) -> u64 {
        self.read(Field::Written)
    }

    /// take room for so many bytes, in one step; none where the limit leaves none
    pub fn take(&self, bytes: u64, limit: Option<u64>) -> Option<Taken> {
        // read first: where a scan begins between the two, this room may count twice till the next one, and is never left out
        let scans = self.read(Field::Scans);
        let is_taken = self.figures.change(Field::Bytes as usize, |now| {
            let fits = limit.is_none_or(|limit| now.saturating_add(bytes) <= limit);
            fits.then(|| now.wrapping_add(bytes))
        });
        is_taken.then_some(Taken { bytes, scans })
    }

    /// is that room in the figure still? a scan puts what it finds in the place of all that was taken before it began, and room
    /// that no write has filled yet is not among what it finds
    pub fn has(&self, taken: &Taken) -> bool {
        self.read(Field::Scans) == taken.scans
    }

    /// room that no write will fill. what a scan has left out already is not taken off once more
    pub fn give_back(&self, taken: &Taken) {
        // no scan begins between the two. with no lock the room stays taken, till the next scan
        let Ok(begins) = self.begins() else { return };
        if self.has(taken) {
            self.figures
                .add(Field::Bytes as usize, taken.bytes.wrapping_neg());
        }
        drop(begins);
    }

    /// whoever has this is alone with the moment that a scan begins. it is another lock than the one that a scan has for as long
    /// as it takes, so no one waits longer than that moment
    fn begins(&self) -> io::Result<File> {
        let file = lock_file_at(&self.path)?;
        match sys::wait_place(&file) {
            true => Ok(file),
            false => Err(io::Error::last_os_error()),
        }
    }

    pub fn note_written(&self, bytes: u64) {
        self.figures.add(Field::Written as usize, bytes);
    }

    /// spend so many bytes of a rate that all share: when what was spent before is paid for
    pub fn spend(&self, bytes: u64, rate: u64) -> u64 {
        let now = sys::awake_ns();
        let mut free = now;
        self.figures.change(Field::SpentTill as usize, |till| {
            free = till.max(now);
            Some(free + span_of(bytes, rate))
        });
        free
    }

    /// set it right, by what is there, in a child: a dir may be large, and the gate has clocks to read. `needs` is what the
    /// write that asks for it would add, by `limit`. `nodes` is asked once its turn has come, so a peer that began by then is in it
    pub fn scan(
        &self,
        needs: u64,
        limit: Option<u64>,
        nodes: impl Fn() -> Vec<Node>,
    ) -> io::Result<Scan> {
        let (from, into) = sys::pipe()?;
        let into = File::from(into);
        let pid = sys::fork_keeping(&[into.as_raw_fd()], || {
            let found = self.scan_here(needs, limit, &nodes);
            let wrote = found.and_then(|found| (&into).write_all(&found.to_le_bytes()));
            i32::from(wrote.is_err())
        })?;
        Ok(Scan {
            from: File::from(from),
            pid,
        })
    }

    fn scan_here(
        &self,
        needs: u64,
        limit: Option<u64>,
        nodes: impl Fn() -> Vec<Node>,
    ) -> io::Result<u64> {
        // one at a time, over all gates: opened anew, since a lock is by who opened it
        let lock = lock_file_at(&self.path)?;
        if !sys::wait_lock(&lock) {
            return Err(io::Error::last_os_error());
        }
        let has_room = limit.is_none_or(|limit| self.bytes().saturating_add(needs) <= limit);
        if !self.owes_scan() && has_room {
            return Ok(LOOK_AGAIN);
        }
        let begins = self.begins()?;
        self.figures.add(Field::Scans as usize, 1);
        let before = self.read(Field::Bytes);
        drop(begins);
        let found = total(&self.dirs, &nodes());
        // a difference, never a new figure: what a peer writes as we look stays counted
        self.figures
            .add(Field::Bytes as usize, found.wrapping_sub(before));
        self.figures.put(Field::Scanned as usize, self.of_dirs);
        Ok(found)
    }
}

/// room that a write took ahead of its bytes, and how many scans had begun by then
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Taken {
    pub bytes: u64,
    scans: u64,
}

/// how long a rate takes for so many bytes, in ns
pub fn span_of(bytes: u64, rate: u64) -> u64 {
    let ns = u128::from(bytes) * 1_000_000_000 / u128::from(rate.max(1));
    u64::try_from(ns).unwrap_or(u64::MAX).min(u64::MAX / 4)
}

/// a scan at work. it is ended where no one waits for it any more
pub struct Scan {
    from: File,
    pid: i32,
}

/// what a scan found
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Found {
    Bytes(u64),
    /// there is room again, by a peer's scan
    LookAgain,
    /// it was ended, or could read naught
    None,
}

impl Scan {
    pub fn fd(&self) -> RawFd {
        self.from.as_raw_fd()
    }

    /// once there is aught to read
    pub fn found(&mut self) -> Found {
        let mut bytes = [0; 8];
        match self.from.read_exact(&mut bytes) {
            Ok(()) => match u64::from_le_bytes(bytes) {
                LOOK_AGAIN => Found::LookAgain,
                found => Found::Bytes(found),
            },
            Err(_) => Found::None,
        }
    }
}

impl Drop for Scan {
    fn drop(&mut self) {
        sys::signal_to(self.pid, libc::SIGKILL);
        sys::exit_of(self.pid);
    }
}

/// what one file takes: its length, or the blocks it has, whichever is more
pub fn size_of(stat: &Metadata) -> u64 {
    stat.len().max(stat.blocks() * 512)
}

/// all bytes below these dirs, and in each file of theirs that has no name any more and is open still
fn total(dirs: &[PathBuf], nodes: &[Node]) -> u64 {
    let mut seen = BTreeSet::new();
    let mut bytes = 0;
    let mut left: Vec<PathBuf> = dirs.to_vec();
    while let Some(dir) = left.pop() {
        for entry in fs::read_dir(dir).into_iter().flatten().flatten() {
            // of a link, the link itself
            let Ok(stat) = entry.metadata() else { continue };
            // a file with two names is one file
            if !stat.is_dir() && stat.nlink() > 1 && !seen.insert((stat.dev(), stat.ino())) {
                continue;
            }
            bytes += size_of(&stat);
            if stat.is_dir() {
                left.push(entry.path());
            }
        }
    }
    for node in nodes {
        for pid in node.pids() {
            bytes += nameless(pid, dirs, &mut seen);
        }
    }
    bytes
}

fn nameless(pid: i32, dirs: &[PathBuf], seen: &mut BTreeSet<(u64, u64)>) -> u64 {
    let mut bytes = 0;
    for entry in fs::read_dir(format!("/proc/{pid}/fd"))
        .into_iter()
        .flatten()
        .flatten()
    {
        let Ok(at) = fs::read_link(entry.path()) else {
            continue;
        };
        let Some(name) = at.as_os_str().as_bytes().strip_suffix(b" (deleted)") else {
            continue;
        };
        let name = Path::new(OsStr::from_bytes(name));
        if !dirs.iter().any(|dir| name.starts_with(dir)) {
            continue;
        }
        let Ok(stat) = fs::metadata(entry.path()) else {
            continue;
        };
        if stat.is_file() && stat.nlink() == 0 && seen.insert((stat.dev(), stat.ino())) {
            bytes += size_of(&stat);
        }
    }
    bytes
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::budgets::Limit;

    fn dir_of(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("gate-count-{name}-{}", sys::own_pid()));
        fs::create_dir_all(dir.join("own/below")).expect("a dir");
        dir
    }

    fn size_below(dir: &Path) -> u64 {
        total(&[dir.to_path_buf()], &[])
    }

    fn found_by(count: &Count, needs: u64, limit: Option<u64>) -> Found {
        count.scan(needs, limit, Vec::new).expect("a scan").found()
    }

    #[test]
    fn a_count_that_two_share() {
        let dir = dir_of("two");
        let own = vec![dir.join("own")];
        let one = Count::at(dir.join("count"), own.clone()).expect("a count");
        let two = Count::at(dir.join("count"), own).expect("the same");
        let written = fs::read(dir.join("count")).expect("its bytes");
        assert_eq!(written[..8], u64::to_le_bytes(FORM));
        assert!(one.owes_scan() && one.size_limit().is_none());
        let taken = one.take(60, Some(100)).expect("room");
        assert!(two.take(60, Some(100)).is_none());
        assert!(two.take(40, Some(100)).is_some());
        assert_eq!(one.bytes(), 100);
        one.give_back(&taken);
        assert_eq!(two.bytes(), 40);
        // naught at all still has to fit
        assert!(two.take(0, Some(39)).is_none());

        let mut limits = Limits::default();
        limits.set(
            Key::DiskSize,
            Some(Limit {
                count: 0,
                layer: "repo.sum".to_string(),
            }),
        );
        one.keep_limits(&limits);
        assert_eq!((two.size_limit(), two.rate_limit()), (Some(0), None));
        fs::remove_dir_all(&dir).expect("gone");
    }

    #[test]
    fn a_scan_sets_it_right() {
        let dir = dir_of("scan");
        let own = dir.join("own");
        let count = Count::at(dir.join("count"), vec![own.clone()]).expect("a count");
        fs::write(own.join("a"), [1; 10_000]).expect("a file");
        fs::hard_link(own.join("a"), own.join("below/b")).expect("its second name");
        std::os::unix::fs::symlink("/etc/passwd", own.join("c")).expect("a link");
        assert!(count.take(1_000_000, None).is_some());

        let blocks = |path: &str| size_of(&fs::symlink_metadata(own.join(path)).expect("it"));
        let all = blocks("a") + blocks("below") + blocks("c");
        assert_eq!(found_by(&count, 1, Some(100)), Found::Bytes(all));
        assert_eq!((count.bytes(), count.owes_scan()), (all, false));
        // a second one finds it done, where there is room, and looks anew where there is none
        assert_eq!(found_by(&count, 1, Some(all + 1)), Found::LookAgain);
        assert_eq!(found_by(&count, 2, Some(all + 1)), Found::Bytes(all));

        // the same file over one dir more owes one
        let more = Count::at(dir.join("count"), vec![own, dir.join("other")]);
        assert!(more.expect("the same").owes_scan());
        fs::remove_dir_all(&dir).expect("gone");
    }

    /// a write took room, a scan left that out since no byte of it was there, and then the write was turned away
    #[test]
    fn what_a_scan_left_out_is_not_taken_off_twice() {
        let dir = dir_of("twice");
        let own = dir.join("own");
        let count = Count::at(dir.join("count"), vec![own.clone()]).expect("a count");
        let taken = count.take(1_000_000, None).expect("room");
        assert_eq!(
            found_by(&count, 1, Some(100)),
            Found::Bytes(size_below(&own))
        );
        assert!(!count.has(&taken));
        count.give_back(&taken);
        assert_eq!(count.bytes(), size_below(&own));
        fs::remove_dir_all(&dir).expect("gone");
    }

    /// by many at once, with a scan after a scan under them: once all is given back, the figure is what is there
    #[test]
    fn no_figure_drifts_as_scans_begin_under_it() {
        let dir = dir_of("drift");
        let own = dir.join("own");
        let at = || Count::at(dir.join("count"), vec![own.clone()]).expect("a count");
        let count = at();
        let least = size_below(&own);
        found_by(&count, 1, Some(0));
        std::thread::scope(|all| {
            for _ in 0..4 {
                all.spawn(|| {
                    let peer = at();
                    for _ in 0..3_000 {
                        let taken = peer.take(1_000_000, None).expect("room");
                        peer.give_back(&taken);
                        // what was taken off twice is less than what is there, or past the end of the numbers
                        assert!((least..1 << 40).contains(&peer.bytes()));
                    }
                });
            }
            for _ in 0..200 {
                let _ = at().scan_here(1, Some(0), Vec::new);
            }
        });
        assert!((least..1 << 40).contains(&count.bytes()));
        found_by(&count, 1, Some(0));
        assert_eq!(count.bytes(), least);
        fs::remove_dir_all(&dir).expect("gone");
    }

    #[test]
    fn a_file_of_an_older_gate_gains_what_it_lacks() {
        let dir = dir_of("older");
        let mut bytes = Vec::new();
        for figure in [FORM, 40, 0, NONE, NONE, 0, 0] {
            bytes.extend_from_slice(&u64::to_le_bytes(figure));
        }
        fs::write(dir.join("count"), bytes).expect("a file");
        let count = Count::at(dir.join("count"), Vec::new()).expect("a count");
        assert_eq!((count.bytes(), count.read(Field::Scans)), (40, 0));
        fs::remove_dir_all(&dir).expect("gone");
    }

    #[test]
    fn a_rate_that_two_share() {
        let dir = dir_of("rate");
        let count = Count::at(dir.join("count"), Vec::new()).expect("a count");
        let now = sys::awake_ns();
        let first = count.spend(1_000, 1_000);
        let second = count.spend(1, 1_000);
        assert!(first >= now);
        assert_eq!(second, first + 1_000_000_000);
        assert_eq!(span_of(u64::MAX, 1), u64::MAX / 4);
        fs::remove_dir_all(&dir).expect("gone");
    }
}
