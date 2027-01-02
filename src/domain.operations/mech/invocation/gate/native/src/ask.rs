//! .what = the socket of an invocation with a disk key: by it a skill in its fence calls a skill, and a hook's shell gets its fence
//! .why  = a fence passes to every child, so a gate in there could make no node, no lock, and no record. this gate is outside it
//! .note = two versions of rhachet meet here, and agree on one message alone: a gate's whole command line, with a zero after
//!   each word. it is started as it is, with the socket as its fd 3, and we read none of its flags
#![forbid(unsafe_code)]

use std::ffi::OsStr;
use std::fs;
use std::io;
use std::os::fd::{AsRawFd, OwnedFd, RawFd};
use std::os::unix::ffi::OsStrExt;
use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::fence::{asks_of, handed_by, Fence};
use crate::first::run_as;
use crate::place::{dir_at, TreeDir};
use crate::reap::let_go_of;
use crate::sys::{self, KernelText};

/// how `RHACHET_MECH_GATE` is written: its path. whoever finds it set is inside a fence
pub const NAME: &str = "RHACHET_MECH_GATE";
/// the first word of a shell that asks for its own fence. each other first word is the path of a gate
const FENCE: &[u8] = b"fence";
/// how long the message of one that connected may take. it is sent in the same breath, and our clocks wait on it
const MESSAGE_WAIT: Duration = Duration::from_millis(250);

pub struct Door {
    listener: OwnedFd,
    pub path: PathBuf,
}

/// where the one of an invocation is
pub fn path_of(dir: &TreeDir, slug: &str) -> PathBuf {
    dir.gates().join(slug)
}

impl Door {
    pub fn open(dir: &TreeDir, slug: &str) -> io::Result<Door> {
        dir_at(&dir.gates())?;
        let path = path_of(dir, slug);
        Ok(Door {
            listener: sys::listen_at(&path)?,
            path,
        })
    }

    pub fn fd(&self) -> RawFd {
        self.listener.as_raw_fd()
    }

    /// whoever has connected by now; none where no one has, with no wait
    pub fn came(&self) -> Option<OwnedFd> {
        let on = [(self.fd(), sys::READABLE)];
        if !sys::wait_any(&on, Some(Duration::ZERO))[0] {
            return None;
        }
        sys::accept(&self.listener).ok()
    }

    /// one that connected: a gate is started for it, or, where it asks for a fence, it comes back
    pub fn heed(&self) -> Option<OwnedFd> {
        let asked = sys::accept(&self.listener).ok()?;
        if !sys::wait_any(&[(asked.as_raw_fd(), sys::READABLE)], Some(MESSAGE_WAIT))[0] {
            return None;
        }
        let message = sys::receive(&asked)?;
        let words = words_in(&message)?;
        if words[0] == [FENCE, &[0]].concat() {
            return Some(asked);
        }
        if is_gate(&words[0]) {
            start_gate(&words, &asked);
        }
        None
    }
}

impl Drop for Door {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.path);
    }
}

fn words_in(message: &[u8]) -> Option<Vec<KernelText>> {
    let rest = message.strip_suffix(&[0])?;
    let mut words = Vec::new();
    for word in rest.split(|byte| *byte == 0) {
        words.extend(sys::kernel_text(word));
    }
    (!words.is_empty()).then_some(words)
}

fn is_gate(word: &[u8]) -> bool {
    let path = Path::new(OsStr::from_bytes(&word[..word.len() - 1]));
    path.is_absolute() && path.file_name().is_some_and(|name| name == "mech.gate")
}

/// it is no child of ours to wait for: one between the two starts it and is over at once
fn start_gate(command: &[KernelText], socket: &OwnedFd) {
    let between = sys::fork_keeping(&[socket.as_raw_fd()], || {
        let _ = let_go_of(&[0, 1, 2]);
        sys::put_at(socket, 3);
        let gate = sys::fork_keeping(&[3], || {
            sys::unblock_all();
            sys::become_program(command, &sys::own_env());
            127
        });
        i32::from(gate.is_err())
    });
    if let Ok(pid) = between {
        sys::exit_of(pid);
    }
}

/// tell the shell of a hook where it may write. what comes back is by whom its writes are asked, once its fence is on
pub fn give_fence(asked: &OwnedFd, own: &Path, temp: Option<&Path>) -> Option<OwnedFd> {
    let mut said = own.as_os_str().as_bytes().to_vec();
    said.push(0);
    said.extend_from_slice(temp.map_or(b"", |temp| temp.as_os_str().as_bytes()));
    said.push(0);
    sys::send(asked, &said).ok()?;
    asks_of(asked)
}

/// `mech.gate fence --by <socket> -- <command…>`: this process puts on the fence that its gate has for it, and becomes the
/// command. where any part fails it is that command all the same, and its gate, which hears of no fence, says so
pub fn become_fenced(args: &[std::ffi::OsString]) -> i32 {
    let [flag, by, end, command @ ..] = args else {
        return crate::words::CODE_UNABLE;
    };
    if flag != "--by" || end != "--" || command.is_empty() {
        return crate::words::CODE_UNABLE;
    }
    let mut words = Vec::with_capacity(command.len());
    for word in command {
        words.extend(sys::kernel_text(word.as_bytes()));
    }
    let by = Path::new(by);
    let mut env = sys::own_env();
    if let Ok(dirs) = put_on(by) {
        let named = [
            ("RHACHET_MECH_DIR", dirs.own.as_path()),
            ("TMPDIR", dirs.temp.as_path()),
            (NAME, by),
        ];
        env = env_with(env, &named);
    }
    match run_as(&words, &env) {}
}

struct Dirs {
    own: PathBuf,
    temp: PathBuf,
}

fn put_on(by: &Path) -> io::Result<Dirs> {
    let unsaid = || io::Error::from(io::ErrorKind::InvalidData);
    let tell = sys::socket_unconnected()?;
    sys::connect(&tell, by)?;
    sys::send(&tell, &[FENCE, &[0]].concat())?;
    let said = sys::receive(&tell).ok_or_else(unsaid)?;
    let mut paths = said
        .split(|byte| *byte == 0)
        .flat_map(|path| [PathBuf::from(OsStr::from_bytes(path))]);
    let own = paths.next().ok_or_else(unsaid)?;
    let temp = paths
        .next()
        .filter(|temp| temp.is_absolute())
        .unwrap_or_else(|| own.clone());
    let fence = Fence {
        own: own.clone(),
        handed: handed_by(sys::own_pid()),
        tell,
    };
    fence.enter()?;
    Ok(Dirs { own, temp })
}

/// an env, with these names set in it in place of what they were
pub fn env_with(env: Vec<KernelText>, named: &[(&str, &Path)]) -> Vec<KernelText> {
    let mut all = Vec::with_capacity(env.len() + named.len());
    for one in env {
        let name = one.split(|byte| *byte == b'=').next().unwrap_or(&[]);
        if !named.iter().any(|(other, _)| other.as_bytes() == name) {
            all.push(one);
        }
    }
    for (name, path) in named {
        all.extend(sys::kernel_text(
            &[name.as_bytes(), b"=", path.as_os_str().as_bytes()].concat(),
        ));
    }
    all
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_message_of_words() {
        let words = words_in(b"/r/bin/mech.gate\0join\0--clone\0\0").expect("four");
        assert_eq!(words.len(), 4);
        assert_eq!(words[3], b"\0");
        assert!(is_gate(&words[0]));
        // one that was cut short, and one that is no gate
        assert!(words_in(b"/r/bin/mech.gate\0jo").is_none());
        assert!(!is_gate(b"/bin/sh\0"));
        assert!(!is_gate(b"mech.gate\0"));
    }

    #[test]
    fn an_env_with_a_name_set_anew() {
        let text = |text: &str| sys::kernel_text(text.as_bytes()).expect("a text");
        let env = vec![text("TMPDIR=/tmp"), text("TMPDIR2=/x"), text("A=b=c")];
        assert_eq!(
            env_with(env, &[("TMPDIR", Path::new("/own/t"))]),
            [text("TMPDIR2=/x"), text("A=b=c"), text("TMPDIR=/own/t")]
        );
    }
}
