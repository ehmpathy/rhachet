//! .what = the first process of an invocation: one that the gate starts, or a hook's shell that is there already, asleep
//! .why  = all else about the two is one: the same looks, the same node, the same watch
#![forbid(unsafe_code)]

use std::convert::Infallible;
use std::fs::{File, OpenOptions};
use std::io::{self, Write};
use std::os::fd::{AsFd, AsRawFd, OwnedFd, RawFd};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::OpenOptionsExt;
use std::path::Path;
use std::time::Duration;

use crate::cgroup::Node;
use crate::fence::Fence;
use crate::sys::{self, Exit, KernelText};

/// what may end the gate, or stop its clock, comes by a file that it reads in its one loop
pub const HEARD: [i32; 6] = [
    libc::SIGINT,
    libc::SIGTERM,
    libc::SIGHUP,
    libc::SIGTSTP,
    libc::SIGCONT,
    libc::SIGUSR1,
];

/// how long one that was told no has to end by itself
const NO_WAIT: Duration = Duration::from_secs(1);

/// what an invocation that the gate starts begins with
pub struct Program {
    pub command: Vec<KernelText>,
    pub env: Vec<KernelText>,
    /// the signals that the invoker chose to ignore, which stay so
    pub ignored: Vec<i32>,
    /// where each of the two goes, but for one that is its invoker's own
    pub stdout: Option<OwnedFd>,
    pub stderr: Option<OwnedFd>,
    /// what it may write in, where it has a disk key
    pub fence: Option<Fence>,
}

pub struct First {
    pub pid: i32,
    /// readable once it is over
    over: OwnedFd,
    kin: Kin,
}

/// whose child it is
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kin {
    /// ours, so its exit is ours to read
    Child,
    /// the dispatcher's, which alone can read that
    Peer,
}

impl First {
    pub fn start(own: &Node, program: &Program) -> io::Result<First> {
        let node = File::open(&own.0)?;
        let gate = sys::own_pid();
        let (pid, over) = sys::start_in(node.as_fd(), || begin(gate, program))?;
        Ok(First {
            pid,
            over,
            kin: Kin::Child,
        })
    }

    /// one that is asleep still: it is in its node before anyone tells it to go
    pub fn join(own: &Node, pid: i32) -> io::Result<First> {
        let over = sys::pidfd_of(pid)?;
        own.adopt(pid)?;
        Ok(First {
            pid,
            over,
            kin: Kin::Peer,
        })
    }

    pub fn fd(&self) -> RawFd {
        self.over.as_raw_fd()
    }

    /// how it ended; it waits till it has. none of a peer, since only its own parent can say
    pub fn exit(&self) -> Option<Exit> {
        if self.kin == Kin::Child {
            return Some(sys::exit_of(self.pid));
        }
        sys::wait_any(&[(self.fd(), sys::READABLE)], None);
        None
    }
}

/// the one word that a shell asleep on its pipe waits for
#[derive(Clone, Copy)]
pub enum Go<'a> {
    Go,
    /// go, by `mech.gate fence --by` that path: it has a disk key, and no one but itself can put its fence on
    Fenced(&'a Path),
    /// go, by `mech.gate keep --as` that text: what it leaves up is to have none of the dispatcher's files open
    Kept(&'a str),
    No,
}

/// say it. what comes back is to stay open till that shell has read it, since a word in a pipe goes with the last who has it open
pub fn tell(pipe: &Path, word: Go) -> io::Result<File> {
    // to open it both ways never waits for a reader, who may be gone, or not there yet
    let mut pipe = OpenOptions::new().read(true).write(true).open(pipe)?;
    let word = match word {
        Go::Go => b"go\n".to_vec(),
        Go::Fenced(by) => [b"fence ", by.as_os_str().as_bytes(), b"\n"].concat(),
        Go::Kept(by) => format!("keep {by}\n").into_bytes(),
        Go::No => b"no\n".to_vec(),
    };
    pipe.write_all(&word)?;
    Ok(pipe)
}

/// wait till that shell is asleep on its pipe, or is over. a gate may be up sooner than the shell has put its own two files in
/// place, and what is read of its files by then is its parent's: a guard's reason would count as a write of its own.
/// it has no clock: a dispatcher ends each gate that is there past its event's time
pub fn wait_asleep(pid: i32, pipe: &Path) -> io::Result<()> {
    // no one else has that pipe open, and linux lets no one open a pipe to write alone till someone has it open to read
    let mut open = OpenOptions::new();
    open.write(true);
    let has_reader = open.clone().custom_flags(libc::O_NONBLOCK).open(pipe);
    match has_reader {
        Err(error) if error.raw_os_error() == Some(libc::ENXIO) => {}
        done => return done.and(Ok(())),
    }
    let over = match sys::pidfd_of(pid) {
        Ok(over) => over,
        // it is gone by now
        Err(_) => return Ok(()),
    };
    // a child sleeps in that open, so this process can hear of both
    let gate = sys::own_pid();
    let opener = sys::fork_keeping(&[], || {
        if sys::end_with_parent(gate) {
            let _ = open.open(pipe);
        }
        0
    })?;
    let opened = sys::pidfd_of(opener);
    if let Ok(opened) = &opened {
        sys::wait_any(
            &[
                (opened.as_raw_fd(), sys::READABLE),
                (over.as_raw_fd(), sys::READABLE),
            ],
            None,
        );
    }
    sys::signal_to(opener, libc::SIGKILL);
    sys::exit_of(opener);
    opened.and(Ok(()))
}

/// one that may not run: it ends by itself, and once it has, it has read why
pub fn turn_away(pipe: &Path, pid: i32) {
    let (Ok(over), Ok(_open)) = (sys::pidfd_of(pid), tell(pipe, Go::No)) else {
        return;
    };
    sys::wait_any(&[(over.as_raw_fd(), sys::READABLE)], Some(NO_WAIT));
}

/// the exit of a peer, as its parent writes it to our stdin; none where that one is gone.
/// no clock: a dispatcher reads its gates in turn, and a slow one may be ahead of us
pub fn exit_told(parent: Option<&OwnedFd>) -> Option<i32> {
    let parent = parent.map_or(-1, |fd| fd.as_raw_fd());
    let due = sys::wait_any(&[(0, sys::READABLE), (parent, sys::READABLE)], None);
    if !due[0] {
        return None;
    }
    let mut line = String::new();
    io::stdin().read_line(&mut line).ok()?;
    line.trim().parse().ok()
}

/// the first process, before it becomes the skill
pub fn begin(gate: i32, program: &Program) -> Infallible {
    if !sys::end_with_parent(gate) {
        sys::end_now(1);
    }
    heed_as_new(&program.ignored);
    for (out, at) in [(&program.stdout, 1), (&program.stderr, 2)] {
        if let Some(out) = out {
            sys::put_at(out, at);
        }
    }
    // whoever called us may have left its streams so that a write to a full pipe fails, and few programs try one again
    sys::wait_on_streams();
    if let Some(fence) = &program.fence {
        // where it can't be put on, the gate hears of no one, says so, and this one runs under its other keys
        let _ = fence.enter();
    }
    run_as(&program.command, &program.env)
}

/// each signal is to this process as to any that begins, but for those that are to stay ignored
pub fn heed_as_new(ignored: &[i32]) {
    for signal in [libc::SIGPIPE, libc::SIGTTOU, libc::SIGTTIN] {
        sys::heed(signal);
    }
    for signal in HEARD.iter().filter(|signal| !ignored.contains(signal)) {
        sys::heed(*signal);
    }
    sys::unblock_all();
}

/// become that command. where it isn't there, this ends as a shell would
pub fn run_as(command: &[KernelText], env: &[KernelText]) -> Infallible {
    let error = sys::become_program(command, env);
    let name = &command[0];
    let name = String::from_utf8_lossy(&name[..name.len() - 1]).into_owned();
    let _ = writeln!(io::stderr(), "{name}: {error}");
    sys::end_now(if error.kind() == io::ErrorKind::NotFound {
        127
    } else {
        126
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::path::PathBuf;
    use std::process::{Child, Command};

    /// a hook's shell, as its dispatcher starts one: `first`, then its own stdout in place, and then it is asleep
    fn shell_that(first: &str, name: &str) -> (PathBuf, Child) {
        let dir = std::env::temp_dir().join(format!("gate-asleep-{name}-{}", sys::own_pid()));
        fs::create_dir_all(&dir).expect("a dir");
        sys::pipe_at(&dir.join("go")).expect("a pipe");
        let shell = Command::new("bash")
            .args(["-c", "eval \"$1\"; exec > out; read -r word <> go", "-"])
            .arg(first)
            .current_dir(&dir)
            .spawn()
            .expect("a shell");
        (dir, shell)
    }

    fn stdout_of(shell: &Child) -> Option<PathBuf> {
        fs::read_link(format!("/proc/{}/fd/1", shell.id())).ok()
    }

    /// however long it takes: one that is late would have its parent's files read as its own
    #[test]
    fn a_shell_has_its_own_files_by_the_time_it_is_asleep() {
        std::thread::scope(|all| {
            for (first, name) in [(":", "soon"), ("sleep 0.2", "later"), ("sleep 5.3", "late")] {
                all.spawn(move || {
                    let (dir, mut shell) = shell_that(first, name);
                    wait_asleep(shell.id() as i32, &dir.join("go")).expect("asleep");
                    let stdout = stdout_of(&shell);
                    // and once more, of one that is asleep already
                    wait_asleep(shell.id() as i32, &dir.join("go")).expect("asleep");
                    shell.kill().expect("ended");
                    shell.wait().expect("over");
                    assert_eq!(stdout, Some(dir.join("out")), "{name}");
                    fs::remove_dir_all(&dir).expect("gone");
                });
            }
        });
    }

    #[test]
    fn a_shell_that_is_over_is_waited_for_no_more() {
        for first in ["exit 0", "sleep 0.1; exit 0"] {
            let (dir, mut shell) = shell_that(first, "over");
            wait_asleep(shell.id() as i32, &dir.join("go")).expect("over");
            shell.wait().expect("over");
            fs::remove_dir_all(&dir).expect("gone");
        }
    }
}
