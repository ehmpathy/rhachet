//! .what = all the gate says to its invoker: how the invocation goes, a line for a person, the last of its stderr
//! .why  = a skill may exit 2 or 201 by itself, so an exit code can't say how it ended. a word can
#![forbid(unsafe_code)]

use std::fs::File;
use std::io::{self, Write};

use crate::args::WordsTo;
use crate::budgets::Key;
use crate::sys;

/// why naught of an invocation could begin here
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Unable {
    Flags,
    /// no node of the user's own
    NoNode,
    /// no runtime dir, or one that takes no write
    NoRuntimeDir,
    /// the kernel would start naught in the node
    NoStart,
}

impl Unable {
    pub fn word(self) -> &'static str {
        match self {
            Unable::Flags => "flags",
            Unable::NoNode => "no-node",
            Unable::NoRuntimeDir => "no-runtime-dir",
            Unable::NoStart => "no-start",
        }
    }
}

/// why one was turned away
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Refused {
    Quarantined,
    SkillFull,
    RoleFull,
    RepoFull,
    KeeperInFence,
}

impl Refused {
    pub fn word(self) -> &'static str {
        match self {
            Refused::Quarantined => "quarantined",
            Refused::SkillFull => "skill-full",
            Refused::RoleFull => "role-full",
            Refused::RepoFull => "repo-full",
            Refused::KeeperInFence => "keeper-in-fence",
        }
    }
}

/// who used up a sum: this invocation, where it had more than half of it, or its peers
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SpentBy {
    Itself,
    Peers,
}

/// how one that began has ended
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum How {
    Ended,
    Broke(Key),
    RoleSpent(SpentBy),
    RepoSpent(SpentBy),
    BoxKill,
    Interrupted,
    TimedOut,
}

impl How {
    /// as its file and the word to its invoker both say it: how, and the cause
    pub fn words(self) -> (&'static str, Option<String>) {
        let spent = |whose: &str, by: SpentBy| match by {
            SpentBy::Itself => Some(format!("{whose} self")),
            SpentBy::Peers => Some(format!("{whose} peers")),
        };
        match self {
            How::Ended => ("ended", None),
            How::Broke(key) => ("cancelled", Some(key.name().to_string())),
            How::RoleSpent(by) => ("cancelled", spent("role-spent", by)),
            How::RepoSpent(by) => ("cancelled", spent("repo-spent", by)),
            How::BoxKill => ("cancelled", Some("box-kill".to_string())),
            How::Interrupted => ("cancelled", Some("interrupted".to_string())),
            How::TimedOut => ("timedout", None),
        }
    }

    /// the two in one line, as its invoker reads them
    pub fn line(self) -> String {
        match self.words() {
            (word, Some(cause)) => format!("{word} {cause}"),
            (word, None) => word.to_string(),
        }
    }

    /// what `rhx` passes on, given the skill's own, or the one of the signal that cut it short
    pub fn code(self, own: i32) -> i32 {
        match self {
            How::Ended | How::Interrupted => own,
            How::TimedOut => 124,
            _ => 201,
        }
    }
}

pub const CODE_REFUSED: i32 = 2;
pub const CODE_UNABLE: i32 = 1;

/// where words go. an invoker that is gone costs a failed write, and no more
pub enum Words {
    Stderr,
    Pipes {
        say: File,
        verdict: File,
    },
    /// to our own version inside a fence, a message each: it says them on, wherever its invoker reads them
    Socket(File),
}

impl Words {
    pub fn of(to: WordsTo) -> io::Result<Words> {
        match to {
            WordsTo::Stderr => Ok(Words::Stderr),
            WordsTo::Pipes { say, verdict } => Ok(Words::Pipes {
                say: sys::adopt(say)?,
                verdict: sys::adopt(verdict)?,
            }),
            WordsTo::Socket(socket) => {
                let socket = sys::adopt(socket)?;
                // who we are comes first, so a signal can be passed on to us
                message(&socket, "gate", sys::own_pid().to_string().as_bytes());
                Ok(Words::Socket(socket))
            }
        }
    }

    /// what `rhx` is to pass on, ahead of a verdict that isn't the skill's own exit. each other invoker reads our own exit
    pub fn exit(&mut self, code: i32) {
        if let Words::Socket(socket) = self {
            message(socket, "exit", code.to_string().as_bytes());
        }
    }

    /// one that a gate outside said, as it came
    pub fn pass_on(&mut self, word: &str) {
        self.verdict(word);
    }

    pub fn unable(&mut self, cause: Unable) {
        self.verdict(&format!("unable {}", cause.word()));
    }

    pub fn refused(&mut self, cause: Refused) {
        self.verdict(&format!("refused {}", cause.word()));
    }

    /// its name goes along where its invoker reads our stderr: a sock's wake writes it on the event
    pub fn began(&mut self, slug: &str) {
        self.verdict("began");
        if let Words::Stderr = self {
            piece("slug", slug.as_bytes());
        }
    }

    pub fn over(&mut self, how: How) {
        self.verdict(&how.line());
    }

    fn verdict(&mut self, word: &str) {
        let line = format!("{word}\n");
        match self {
            Words::Stderr => piece("verdict", line.as_bytes()),
            Words::Pipes { verdict, .. } => drop(verdict.write_all(line.as_bytes())),
            Words::Socket(socket) => message(socket, "verdict", word.as_bytes()),
        }
    }

    /// a line for a person, or more of them
    pub fn say(&mut self, text: &str) {
        if text.is_empty() {
            return;
        }
        match self {
            Words::Stderr => piece("say", text.as_bytes()),
            Words::Pipes { say, .. } => drop(say.write_all(text.as_bytes())),
            Words::Socket(socket) => {
                for part in text.as_bytes().chunks(sys::MESSAGE_MOST / 2) {
                    message(socket, "say", part);
                }
            }
        }
    }

    /// the last of what the skill printed on its stderr
    pub fn err(&mut self, bytes: &[u8]) {
        if let (Words::Stderr, false) = (self, bytes.is_empty()) {
            piece("err", bytes);
        }
    }
}

/// one whole message, its name on the first line
fn message(socket: &File, name: &str, bytes: &[u8]) {
    let _ = sys::send(socket, &[name.as_bytes(), b"\n", bytes].concat());
}

/// its name and its length ahead, so no text is ever read as another
fn piece(name: &str, bytes: &[u8]) {
    let head = format!("{name} {}\n", bytes.len());
    let _ = io::stderr().write_all(&[head.as_bytes(), bytes].concat());
}

#[cfg(test)]
mod tests {
    use super::*;

    /// each word there is. a new one has no arm here, so it won't compile till it is in this list
    fn all_first() -> Vec<String> {
        let mut all = Vec::new();
        for cause in [
            Unable::Flags,
            Unable::NoNode,
            Unable::NoRuntimeDir,
            Unable::NoStart,
        ] {
            match cause {
                Unable::Flags | Unable::NoNode | Unable::NoRuntimeDir | Unable::NoStart => {
                    all.push(format!("first\tunable {}", cause.word()));
                }
            }
        }
        for cause in [
            Refused::Quarantined,
            Refused::SkillFull,
            Refused::RoleFull,
            Refused::RepoFull,
            Refused::KeeperInFence,
        ] {
            match cause {
                Refused::Quarantined
                | Refused::SkillFull
                | Refused::RoleFull
                | Refused::RepoFull
                | Refused::KeeperInFence => all.push(format!("first\trefused {}", cause.word())),
            }
        }
        all
    }

    fn all_last() -> Vec<String> {
        let mut hows = vec![How::Ended];
        hows.extend(Key::ALL.into_iter().flat_map(|key| [How::Broke(key)]));
        for by in [SpentBy::Itself, SpentBy::Peers] {
            hows.extend([How::RoleSpent(by), How::RepoSpent(by)]);
        }
        hows.extend([How::BoxKill, How::Interrupted, How::TimedOut]);
        let mut all = Vec::new();
        for how in hows {
            match how {
                How::Ended
                | How::Broke(_)
                | How::RoleSpent(_)
                | How::RepoSpent(_)
                | How::BoxKill
                | How::Interrupted
                | How::TimedOut => all.push(format!("last\t{}", how.line())),
            }
        }
        all
    }

    /// `asMechInvocationOutcomeOfWords.integration.test.ts` reads this same list
    #[test]
    fn each_word_is_one_that_typescript_knows() {
        let listed = include_str!("../../../../../../.test/assets/mech/gateWords.tsv");
        let mut listed: Vec<String> = listed
            .lines()
            .filter(|line| !line.starts_with("# "))
            .flat_map(|line| [line.to_string()])
            .collect();
        let mut said = [all_first(), all_last()].concat();
        listed.sort_unstable();
        said.sort_unstable();
        assert_eq!(said, listed);
    }
}
