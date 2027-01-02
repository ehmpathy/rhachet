//! .what = the private dir of a hook that is a plain command: what its shell, its gate, and an `rhx` inside it tell each other
//! .why  = where no budget reaches that command, its shell alone is ended at its time. so an `rhx` in there asks the dir whether
//!   the time ran out, and a guard whose `rhx` we stopped is denied by it, whatever its shell line ends with
#![forbid(unsafe_code)]

use std::fs::{self, File, OpenOptions};
use std::io::Write;
use std::os::fd::{AsRawFd, OwnedFd, RawFd};
use std::path::{Path, PathBuf};

use crate::sys;

const SHELL: &str = "shell";
const TIMED_OUT: &str = "timedout";
const STOPPED: &str = "stopped";

/// one byte: this hook's time ran out. it is there before that shell is ended, so whoever sees the end can ask why
pub fn note_timed_out(dir: &Path) {
    if let Ok(mut file) = OpenOptions::new().append(true).open(dir.join(TIMED_OUT)) {
        let _ = file.write_all(b".");
    }
}

/// the hook around this invocation, for as long as its shell is there
pub struct Under {
    dir: PathBuf,
    /// open from the start, since the dispatcher takes the dir away as it exits
    timed_out: File,
    shell: OwnedFd,
}

impl Under {
    /// none where that hook is over: then this invocation goes on to its own end
    pub fn of(dir: &Path) -> Option<Under> {
        let timed_out = File::open(dir.join(TIMED_OUT)).ok()?;
        let text = fs::read_to_string(dir.join(SHELL)).ok()?;
        let mut words = text.split_whitespace();
        let pid: i32 = words.next()?.parse().ok()?;
        let ticks: u64 = words.next()?.parse().ok()?;
        let shell = sys::pidfd_of(pid).ok()?;
        // a pid may be another's by now, and the moment it began tells
        (start_ticks_of(pid)? == ticks).then(|| Under {
            dir: dir.to_path_buf(),
            timed_out,
            shell,
        })
    }

    pub fn shell_fd(&self) -> RawFd {
        self.shell.as_raw_fd()
    }

    pub fn has_timed_out(&self) -> bool {
        self.timed_out.metadata().is_ok_and(|stat| stat.len() > 0)
    }

    /// the word of an invocation that we stopped, before anyone hears it
    pub fn note_stopped(&self, word: &str) {
        if let Ok(mut file) = OpenOptions::new()
            .append(true)
            .create(true)
            .open(self.dir.join(STOPPED))
        {
            let _ = file.write_all(format!("{word}\n").as_bytes());
        }
    }
}

/// the 22nd field of its stat. its name is in brackets, and may have a space or a bracket of its own
fn start_ticks_of(pid: i32) -> Option<u64> {
    let text = fs::read_to_string(format!("/proc/{pid}/stat")).ok()?;
    text.rsplit_once(") ")?.1.split(' ').nth(19)?.parse().ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dir_of(name: &str, shell: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("mech-hook-{name}-{}", sys::own_pid()));
        fs::create_dir_all(&dir).expect("a dir");
        fs::write(dir.join(SHELL), shell).expect("its shell");
        fs::write(dir.join(TIMED_OUT), "").expect("its time");
        dir
    }

    #[test]
    fn a_hook_that_is_there() {
        let ticks = start_ticks_of(sys::own_pid()).expect("ticks");
        let dir = dir_of("there", &format!("{} {ticks}\n", sys::own_pid()));
        let under = Under::of(&dir).expect("a hook");
        assert!(!under.has_timed_out());
        note_timed_out(&dir);
        assert!(under.has_timed_out());
        under.note_stopped("cancelled time.wall");
        assert_eq!(
            fs::read_to_string(dir.join(STOPPED)).expect("words"),
            "cancelled time.wall\n"
        );
        fs::remove_dir_all(&dir).expect("gone");
        // the dispatcher took it away: what is open still tells, and no dir comes back
        assert!(under.has_timed_out());
        under.note_stopped("cancelled time.wall");
        assert!(!dir.exists());
    }

    #[test]
    fn a_hook_that_is_over() {
        let dir = dir_of("over", &format!("{} 1\n", sys::own_pid()));
        assert!(Under::of(&dir).is_none());
        fs::remove_dir_all(&dir).expect("gone");
        assert!(Under::of(&dir).is_none());
    }
}
