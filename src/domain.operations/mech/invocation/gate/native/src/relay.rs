//! .what = the relay of one keeper's invocation: a child in typescript, that makes its box and stands in for each engine
//! .why  = a box is systemd's, and an engine has words of its own. the gate knows neither. it hears where the invocation goes,
//!   what is in its env, and what a person is to read
//! .note = one word a line, a tab between fields: `asMechKeeperRelayLine`. a word that isn't known is passed over
#![forbid(unsafe_code)]

use std::fs::File;
use std::io::{self, Read};
use std::os::fd::{AsRawFd, OwnedFd};
use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::args::Ask;
use crate::budgets::Key;
use crate::limits;
use crate::place::TreeDir;
use crate::settle::become_peer;
use crate::sys;
use crate::text::life_text;

/// how much longer than an engine may take the relay has to say that it took too long
const SAY_SO_WAIT: Duration = Duration::from_secs(1);

#[derive(Clone, Debug, PartialEq, Eq)]
enum Word {
    /// below the user's own service
    Box(PathBuf),
    Quarantined,
    /// no box could be made
    Plain,
    Unkept(Key),
    Env(String, String),
    Said(String),
    Ready,
}

impl Word {
    fn of(line: &str) -> Option<Word> {
        let fields: Vec<String> = line
            .split('\t')
            .flat_map(|field| [life_text(field)])
            .collect();
        let fields: Vec<&str> = fields.iter().flat_map(|field| [field.as_str()]).collect();
        match fields[..] {
            ["box", node, ..] if !node.is_empty() => Some(Word::Box(PathBuf::from(node))),
            ["quarantined", ..] => Some(Word::Quarantined),
            ["plain", ..] => Some(Word::Plain),
            ["unkept", key, ..] => Key::of(key).and_then(|key| Some(Word::Unkept(key))),
            ["env", name, value, ..] if !name.is_empty() => {
                Some(Word::Env(name.to_string(), value.to_string()))
            }
            ["said", text, ..] => Some(Word::Said(text.to_string())),
            ["ready", ..] => Some(Word::Ready),
            _ => None,
        }
    }
}

enum Heard {
    Word(Word),
    Late,
    /// it said its last
    Over,
    /// whoever called wants no more of it, or is gone
    Cut,
}

/// what may cut a wait short
pub struct Wards<'a> {
    pub signals: &'a File,
    /// readable once whoever started the gate is over
    pub invoker: Option<&'a OwnedFd>,
}

/// where the invocation goes
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Whither {
    /// below the user's own service
    Box(PathBuf),
    /// systemd would make none
    Plain,
    /// no word of it came in time
    Late,
    /// its trigg is, by now
    Quarantined,
}

/// all that it said ahead of the start
pub struct Ahead {
    pub whither: Whither,
    pub unkept: Vec<Key>,
    pub env: Vec<(String, String)>,
    pub said: Vec<String>,
    /// each signal that came as we waited: whoever is started next is to hear of them
    pub early: Vec<i32>,
}

pub struct Relay {
    pid: i32,
    /// its stdin: it hears that the invocation is over as that closes, by us or by our death
    tells: Option<OwnedFd>,
    hears: File,
    /// a line that isn't whole yet
    rest: Vec<u8>,
}

impl Relay {
    pub fn start(ask: &Ask, dir: &TreeDir, base: &Path, sums: &[String]) -> io::Result<Relay> {
        let (their_in, tells) = sys::pipe()?;
        let (hears, their_out) = sys::pipe()?;
        let mut words = vec!["mech", "relay"];
        words.extend(["--skill", &ask.mech.address, "--trigg", &ask.trigg]);
        if let Some(clone) = &ask.clone {
            words.extend(["--clone", clone]);
        }
        if !sums.is_empty() {
            words.push("--slice");
            words.extend(sums.iter().flat_map(|slice| [slice.as_str()]));
        }
        let gate = sys::own_pid();
        let pid = sys::fork_keeping(&[their_in.as_raw_fd(), their_out.as_raw_fd()], || {
            if !sys::end_with_parent(gate) || crate::reap::let_go_of(&[2]).is_err() {
                return 1;
            }
            sys::put_at(&their_in, 0);
            sys::put_at(&their_out, 1);
            become_peer(&dir.tree, base, &words)
        })?;
        sys::never_wait_on(&hears);
        Ok(Relay {
            pid,
            tells: Some(tells),
            hears: File::from(hears),
            rest: Vec::new(),
        })
    }

    /// where the invocation goes, and then what its engines need. each part has its own wait
    pub fn ahead(&mut self, wards: &Wards) -> Ahead {
        let mut ahead = Ahead {
            whither: Whither::Late,
            unkept: Vec::new(),
            env: Vec::new(),
            said: Vec::new(),
            early: Vec::new(),
        };
        let mut until = until(limits::SLICE_WAIT.span());
        loop {
            match self.next(until, Some(wards), &mut ahead.early) {
                Heard::Word(Word::Box(node)) => {
                    ahead.whither = Whither::Box(node);
                    until = self::until(limits::ENGINE_WAIT.span() * 2 + SAY_SO_WAIT);
                }
                Heard::Word(Word::Plain) => ahead.whither = Whither::Plain,
                Heard::Word(Word::Quarantined) => {
                    ahead.whither = Whither::Quarantined;
                    return ahead;
                }
                Heard::Word(Word::Unkept(key)) => ahead.unkept.push(key),
                Heard::Word(Word::Env(name, value)) => ahead.env.push((name, value)),
                Heard::Word(Word::Said(text)) => ahead.said.push(text),
                Heard::Word(Word::Ready) | Heard::Late | Heard::Over => return ahead,
                Heard::Cut => {
                    // it was no fault of systemd's, so no one is to pass its box by for that
                    if ahead.whither == Whither::Late {
                        ahead.whither = Whither::Plain;
                    }
                    return ahead;
                }
            }
        }
    }

    /// the invocation is over: it looks then at what that left outside
    pub fn tell_over(&mut self) {
        self.tells = None;
    }

    /// what it found there
    pub fn last_said(mut self) -> Vec<String> {
        self.tell_over();
        let until = until(limits::ENGINE_WAIT.span() + SAY_SO_WAIT);
        let mut said = Vec::new();
        while let Heard::Word(word) = self.next(until, None, &mut Vec::new()) {
            if let Word::Said(text) = word {
                said.push(text);
            }
        }
        said
    }

    fn next(&mut self, until: u64, wards: Option<&Wards>, early: &mut Vec<i32>) -> Heard {
        loop {
            while let Some(end) = self.rest.iter().position(|byte| *byte == b'\n') {
                let line: Vec<u8> = self.rest.drain(..=end).collect();
                if let Some(word) = Word::of(&String::from_utf8_lossy(&line[..end])) {
                    return Heard::Word(word);
                }
            }
            let left = until.saturating_sub(sys::awake_ns());
            if left == 0 {
                return Heard::Late;
            }
            let signals = wards.map_or(-1, |wards| wards.signals.as_raw_fd());
            let invoker = wards
                .and_then(|wards| wards.invoker)
                .map_or(-1, |fd| fd.as_raw_fd());
            let due = sys::wait_any(
                &[
                    (self.hears.as_raw_fd(), sys::READABLE),
                    (signals, sys::READABLE),
                    (invoker, sys::READABLE),
                ],
                Some(Duration::from_nanos(left)),
            );
            let mut is_cut = due[2];
            if let (true, Some(wards)) = (due[1], wards) {
                while let Some(came) = sys::next_signal(wards.signals) {
                    early.push(came.signal);
                    is_cut |= matches!(came.signal, libc::SIGINT | libc::SIGTERM | libc::SIGHUP);
                }
            }
            if is_cut {
                return Heard::Cut;
            }
            if due[0] {
                let mut part = [0; 16_384];
                match self.hears.read(&mut part) {
                    Ok(count) if count > 0 => self.rest.extend_from_slice(&part[..count]),
                    Err(error) if error.kind() == io::ErrorKind::WouldBlock => {}
                    _ => return Heard::Over,
                }
            }
        }
    }
}

impl Drop for Relay {
    /// all it does is safe to cut short: a box's lock goes with it, and whoever is next settles what it began
    fn drop(&mut self) {
        sys::signal_to(self.pid, libc::SIGKILL);
        sys::exit_of(self.pid);
    }
}

fn until(span: Duration) -> u64 {
    sys::awake_ns() + span.as_nanos() as u64
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::life::line_of;

    #[test]
    fn a_word_a_line() {
        assert_eq!(
            Word::of("box\trhachet.slice/a.slice"),
            Some(Word::Box(PathBuf::from("rhachet.slice/a.slice")))
        );
        assert_eq!(
            Word::of("env\tDOCKER_HOST\tunix:///a%09b"),
            Some(Word::Env(
                "DOCKER_HOST".to_string(),
                "unix:///a\tb".to_string()
            ))
        );
        assert_eq!(
            Word::of("said\tone%0Atwo"),
            Some(Word::Said("one\ntwo".to_string()))
        );
        assert_eq!(
            Word::of("unkept\tproc.depth"),
            Some(Word::Unkept(Key::Depth))
        );
        assert_eq!(Word::of(""), None);
    }

    /// the line it was read from. of a `plain`, why there is no box is for a person, and isn't read
    fn line(word: &Word) -> String {
        let fields = match word {
            Word::Box(node) => vec!["box", node.to_str().expect("utf8")],
            Word::Quarantined => vec!["quarantined"],
            Word::Plain => vec!["plain"],
            Word::Unkept(key) => vec!["unkept", key.name()],
            Word::Env(name, value) => vec!["env", name, value],
            Word::Said(text) => vec!["said", text],
            Word::Ready => vec!["ready"],
        };
        line_of(&fields)
    }

    /// `asMechKeeperRelayLine.test.ts` reads this same list
    #[test]
    fn each_word_that_typescript_says() {
        let listed = include_str!("../../../../../../.test/assets/mech/relayWords.tsv");
        for case in listed.lines().filter(|line| !line.starts_with("# ")) {
            let (whose, said) = case.split_once('\t').expect("two fields");
            let said = said.replace("<tab>", "\t");
            let word = Word::of(&said);
            if whose == "none" {
                assert_eq!(word, None, "of {case}");
                continue;
            }
            let word = word.expect(case);
            let read = match word {
                Word::Plain => "plain\n".to_string(),
                _ => format!("{said}\n"),
            };
            assert_eq!(line(&word), read, "of {case}");
        }
    }
}
