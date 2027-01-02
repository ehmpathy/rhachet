//! .what = `mech.gate start` from inside a disk fence: the child connects to its invoker's gate, and a gate of this very version
//!   is started out there for it. this process passes on what that one says
//! .why  = the skill stays a child of whoever called it, with its streams and its exit code, while each file of ours is written
//!   outside. so its invoker sees the same as anywhere
//! .note = both ends of the socket are of one version, since the command line that we send names our own program
#![forbid(unsafe_code)]

use std::ffi::{OsStr, OsString};
use std::fs::File;
use std::io::{Read, Write};
use std::os::fd::{AsRawFd, RawFd};
use std::os::unix::ffi::OsStrExt;
use std::path::Path;

use crate::args::Ask;
use crate::boxes::Keeps;
use crate::first::{begin, Program};
use crate::output::Outs;
use crate::reap::let_go_of;
use crate::sys::{self, Exit, SignalSender};
use crate::watch::Tail;
use crate::words::{Unable, Words, CODE_REFUSED, CODE_UNABLE};

/// what the gate out there says, a message each
enum Said {
    /// who it is, so a signal can be passed on to it
    Gate(i32),
    /// how the invocation goes, as its invoker reads it
    Verdict(String),
    /// a line for a person
    Say(String),
    /// what `rhx` is to pass on, where the skill's own exit isn't it
    Exit(i32),
}

impl Said {
    fn of(message: &[u8]) -> Option<Said> {
        let text = String::from_utf8_lossy(message);
        let (name, rest) = text.split_once('\n')?;
        match name {
            "gate" => rest.parse().ok().and_then(|pid| Some(Said::Gate(pid))),
            "verdict" => Some(Said::Verdict(rest.trim_end().to_string())),
            "say" => Some(Said::Say(rest.to_string())),
            "exit" => rest.parse().ok().and_then(|code| Some(Said::Exit(code))),
            _ => None,
        }
    }
}

/// what this gate would do itself, had it no fence around it, by the one at the other end of `by`. `args` are our own
pub fn call_out(
    ask: &Ask,
    args: &[OsString],
    program: Program,
    signals: &File,
    by: &Path,
    words: &mut Words,
) -> Result<i32, Unable> {
    let unable = |_| Unable::NoNode;
    let message = message_of(args).ok_or(Unable::NoNode)?;
    // a keeper is turned away out there, before aught of it begins
    let outs = Outs::of(ask, "", Keeps::Naught).map_err(unable)?;
    let program = Program {
        stdout: outs.stdout,
        stderr: outs.stderr,
        ..program
    };
    let socket = sys::socket_unconnected().map_err(unable)?;
    let (hears, told) = sys::pipe().map_err(unable)?;
    let (waits, go) = sys::pipe().map_err(unable)?;

    let gate = sys::own_pid();
    let (pid, over) = sys::start_here(|| {
        // the kernel notes who connects, so the child itself does. then it sleeps till it is told to go
        let asked = sys::connect(&socket, by).and_then(|()| sys::send(&socket, &message));
        if !sys::end_with_parent(gate)
            || asked.is_err()
            || File::from(told).write_all(b".").is_err()
        {
            sys::end_now(1);
        }
        if File::from(waits).read_exact(&mut [0]).is_err() {
            sys::end_now(1);
        }
        begin(gate, &program)
    })
    .map_err(unable)?;
    drop(program);
    let mut child = Child {
        pid,
        exit: None,
        go: Some(File::from(go)),
    };
    // no word of it: it could ask no one
    if File::from(hears).read_exact(&mut [0]).is_err() {
        return Err(Unable::NoNode);
    }

    let mut tail = outs.read.and_then(|from| Some(Tail::of(from)));
    let mut out_there = None;
    // what came before we knew who to pass it on to
    let mut early: Vec<i32> = Vec::new();
    let mut code = None;
    let mut last: Option<Exit> = None;
    loop {
        let due = sys::wait_any(
            &[
                (signals.as_raw_fd(), sys::READABLE),
                (socket.as_raw_fd(), sys::READABLE),
                (tail.as_ref().map_or(-1, Tail::fd), sys::READABLE),
                // its end is the other gate's to tell of. but one that ends before that is ours to have noted
                (
                    if last.is_some() { -1 } else { over.as_raw_fd() },
                    sys::READABLE,
                ),
            ],
            None,
        );
        while due[0] {
            let Some(came) = sys::next_signal(signals) else {
                break;
            };
            // what a terminal sends goes to its whole group, and that gate is of it
            if came.sender == SignalSender::Process {
                match out_there {
                    Some(pid) => sys::signal_to(pid, came.signal),
                    None => early.push(came.signal),
                }
            }
        }
        if let (true, Some(tail)) = (due[2], &mut tail) {
            tail.take();
        }
        if due[3] {
            last = Some(child.exit());
        }
        if !due[1] {
            continue;
        }
        let Some(message) = sys::receive(&socket) else {
            break;
        };
        match Said::of(&message) {
            Some(Said::Gate(pid)) => {
                out_there = Some(pid);
                for signal in early.drain(..) {
                    sys::signal_to(pid, signal);
                }
            }
            Some(Said::Say(text)) => words.say(&text),
            Some(Said::Exit(exit)) => code = Some(exit),
            Some(Said::Verdict(verdict)) => {
                words.pass_on(&verdict);
                match verdict.split(' ').next().unwrap_or("") {
                    "began" => {
                        child.let_go();
                        // `$(rhx a)` waits till each end of its stdout is closed
                        let _ = let_go_of(&[0, 1]);
                    }
                    "refused" => code = Some(CODE_REFUSED),
                    "unable" => code = Some(CODE_UNABLE),
                    word => {
                        let own = child.exit();
                        if word == "ended" {
                            code = Some(own.code());
                            let _ = sys::send(&socket, own.code().to_string().as_bytes());
                        }
                        // out there no one can tell how it took a signal: only its parent sees that a trap of its own ended it
                        if let ("cancelled interrupted", Exit::Code(own)) = (verdict.as_str(), own)
                        {
                            code = Some(own);
                        }
                        if let Some(tail) = tail.take() {
                            words.err(&tail.last());
                        }
                    }
                }
            }
            None => {}
        }
    }
    match (code, child.go.is_some()) {
        (Some(code), _) => Ok(code),
        // that gate was gone before it said aught, so whoever called us runs it
        (None, true) => Err(Unable::NoNode),
        (None, false) => Ok(CODE_UNABLE),
    }
}

/// the skill to be. it is ended with us, wherever we stop
struct Child {
    pid: i32,
    exit: Option<Exit>,
    /// it sleeps till a byte comes by this
    go: Option<File>,
}

impl Child {
    fn let_go(&mut self) {
        if let Some(mut go) = self.go.take() {
            let _ = go.write_all(b".");
        }
    }

    fn exit(&mut self) -> Exit {
        *self.exit.get_or_insert_with(|| sys::exit_of(self.pid))
    }
}

impl Drop for Child {
    fn drop(&mut self) {
        if self.exit.is_none() {
            sys::signal_to(self.pid, libc::SIGKILL);
            self.exit();
        }
    }
}

/// the command line of the gate we want out there: this very program, with our own flags but for those of where its words go
fn message_of(args: &[OsString]) -> Option<Vec<u8>> {
    let gate = std::env::current_exe().ok()?;
    let mut message = Vec::new();
    let mut add = |word: &OsStr| {
        message.extend_from_slice(word.as_bytes());
        message.push(0);
    };
    add(gate.as_os_str());
    for word in ["join", "--over", "3"] {
        add(OsStr::new(word));
    }
    let mut args = args.iter();
    while let Some(word) = args.next() {
        match word.to_str() {
            Some("--") | None => break,
            Some("--words") => {}
            Some("--say" | "--verdict") => {
                args.next();
            }
            Some("--plain") => add(word),
            Some(_) => {
                add(word);
                add(args.next()?);
            }
        }
    }
    (message.len() < sys::MESSAGE_MOST).then_some(message)
}

/// the last word of one that ended: its exit, as its parent in there read it; none where that one is gone
pub fn exit_told_by(socket: RawFd) -> Option<i32> {
    String::from_utf8(sys::receive(&socket)?).ok()?.parse().ok()
}

/// who asked, by the kernel's own word, and whoever that one is a child of
pub struct Caller {
    pub pid: i32,
    pub parent: i32,
}

impl Caller {
    pub fn of(socket: RawFd) -> Option<Caller> {
        let pid = sys::peer_of(&socket)?;
        Some(Caller {
            pid,
            parent: parent_of(pid)?,
        })
    }

    pub fn is_there(&self) -> bool {
        parent_of(self.pid) == Some(self.parent)
    }
}

fn parent_of(pid: i32) -> Option<i32> {
    let status = std::fs::read_to_string(format!("/proc/{pid}/status")).ok()?;
    let line = status.lines().find_map(|line| line.strip_prefix("PPid:"))?;
    line.trim().parse().ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn our_own_flags_but_for_the_words() {
        let line =
            "--tree /t --skill skill://a --say 3 --verdict 4 --plain --clone x -- echo --words";
        let mut args = Vec::new();
        for word in line.split(' ') {
            args.push(OsString::from(word));
        }
        let message = message_of(&args).expect("a message");
        let text = String::from_utf8(message).expect("a text");
        let (_, rest) = text.split_once('\0').expect("a gate");
        assert_eq!(
            rest.replace('\0', " "),
            "join --over 3 --tree /t --skill skill://a --plain --clone x "
        );
    }
}
