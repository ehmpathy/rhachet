//! .what = where an invocation's own words go: to its invoker, to a pipe the gate reads, or into the person's journal
//! .why  = no one is there to read what a tick or an event prints. a file of ours would be one that no one sees fill the
//!   disk; the journal has a limit of its own, drops its oldest, and takes words after the gate is gone
//! .note = what a keeper leaves up has its streams open for as long as it is up. so those are the journal's too, and as the
//!   keeper is over, its words are read back from there for whoever called
#![forbid(unsafe_code)]

use std::ffi::OsString;
use std::fs::{File, OpenOptions};
use std::io::{self, Write};
use std::net::Shutdown;
use std::os::fd::OwnedFd;
use std::os::unix::ffi::OsStrExt;
use std::os::unix::net::UnixStream;
use std::path::Path;
use std::process::Command;
use std::time::Duration;

use crate::args::{Ask, WordsTo};
use crate::ask::env_with;
use crate::boxes::Keeps;
use crate::first::run_as;
use crate::limits;
use crate::settle::run_within;
use crate::sys;
use crate::text::{life_field, life_text, TriggKind};
use crate::words::CODE_UNABLE;

const JOURNAL: &str = "/run/systemd/journal/stdout";
/// how often the journal is asked for words that aren't there yet, and how far apart: it takes a moment to write them
const ASKS: usize = 5;
const ASK_AGAIN: Duration = Duration::from_millis(20);
const ASK_WAIT: Duration = Duration::from_secs(2);
/// the most lines of it that are read back
const LINES_MOST: &str = "2000";

/// which of the two streams
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Stream {
    Stdout,
    Stderr,
}

/// what the skill gets as its stdout and its stderr: none is its invoker's own
#[derive(Default)]
pub struct Outs {
    pub stdout: Option<OwnedFd>,
    pub stderr: Option<OwnedFd>,
    /// the end that the gate reads of its stderr
    pub read: Option<OwnedFd>,
    pub back: Back,
}

/// is its stderr to be read back from the journal, for whoever called?
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Back {
    #[default]
    No,
    Yes,
}

impl Outs {
    pub fn of(ask: &Ask, slug: &str, keeps: Keeps) -> io::Result<Outs> {
        // a hook's shell has its own already, by its dispatcher
        if let WordsTo::Pipes { .. } | WordsTo::Socket(_) = ask.words {
            return Ok(Outs::default());
        }
        if matches!(ask.kind, TriggKind::Cron | TriggKind::Sock) {
            let journal =
                journal_of(slug, Stream::Stderr).and_then(|out| Ok((out.try_clone()?, out)));
            if let Ok((stdout, stderr)) = journal {
                return Ok(Outs {
                    stdout: Some(stdout),
                    stderr: Some(stderr),
                    ..Outs::default()
                });
            }
        }
        if keeps == Keeps::Up {
            if let Ok(stderr) = journal_of(slug, Stream::Stderr) {
                return Ok(Outs {
                    stderr: Some(stderr),
                    back: Back::Yes,
                    ..Outs::default()
                });
            }
        }
        let (read, write) = sys::pipe()?;
        Ok(Outs {
            stderr: Some(write),
            read: Some(read),
            ..Outs::default()
        })
    }
}

/// what the journal has a stream of an invocation under
fn identifier(slug: &str, stream: Stream) -> String {
    match stream {
        Stream::Stdout => format!("rhachet-{slug}.out"),
        Stream::Stderr => format!("rhachet-{slug}"),
    }
}

/// a stream into the journal, under the invocation's own name
fn journal_of(slug: &str, stream: Stream) -> io::Result<OwnedFd> {
    let mut journal = UnixStream::connect(JOURNAL)?;
    // its name, no unit, priority 6, and then no to each: a level ahead of a line, to syslog, to kmsg, to the console
    let head = format!("{}\n\n6\n0\n0\n0\n0\n", identifier(slug, stream));
    journal.write_all(head.as_bytes())?;
    journal.shutdown(Shutdown::Read)?;
    Ok(OwnedFd::from(journal))
}

/// the last that an invocation said there. none said, and none written yet, look the same: so it is asked a few times
pub fn read_back(slug: &str, stream: Stream) -> Vec<u8> {
    for _ in 0..ASKS {
        let mut ask = Command::new("journalctl");
        ask.args(["--user", "--no-pager", "--quiet", "--output", "cat"])
            .args(["--lines", LINES_MOST, "--identifier"])
            .arg(identifier(slug, stream));
        let Ok(mut said) = run_within(ask, "", ASK_WAIT) else {
            return Vec::new();
        };
        if !said.is_empty() {
            let over = said
                .len()
                .saturating_sub(limits::STDERR_KEPT.count as usize);
            said.drain(..over);
            return said;
        }
        sys::wait_any(&[], Some(ASK_AGAIN));
    }
    Vec::new()
}

/// the two files of a hook's shell, open before it goes: its dispatcher reads them once its gate has said how that went
pub struct Handed {
    files: Vec<(Stream, File)>,
}

impl Handed {
    pub fn of(pid: i32) -> Handed {
        let mut files = Vec::new();
        for (stream, at) in [(Stream::Stdout, 1), (Stream::Stderr, 2)] {
            let path = format!("/proc/{pid}/fd/{at}");
            files.extend(
                OpenOptions::new()
                    .append(true)
                    .open(path)
                    .ok()
                    .filter(|file| file.metadata().is_ok_and(|stat| stat.is_file()))
                    .and_then(|file| Some((stream, file))),
            );
        }
        Handed { files }
    }

    /// what it said into the journal, where it would have been with no gate
    pub fn give_back(self, slug: &str) {
        for (stream, mut file) in self.files {
            let _ = file.write_all(&read_back(slug, stream));
        }
    }
}

/// all that a hook's shell is told as it is to go and leave aught up: its name, and each name of its env with its value. a last
/// field that says naught is there for a shell that cuts what is blank at the end
pub fn kept_text(slug: &str, env: &[(String, String)]) -> String {
    let mut fields = vec![life_field(slug)];
    for (name, value) in env {
        fields.extend([life_field(name), life_field(value)]);
    }
    fields.push(".".to_string());
    fields.join("\t")
}

fn kept_of(text: &str) -> Option<(String, Vec<(String, String)>)> {
    let fields: Vec<String> = text
        .split('\t')
        .flat_map(|field| [life_text(field)])
        .collect();
    let [slug, pairs @ .., end] = &fields[..] else {
        return None;
    };
    if end != "." || pairs.len() % 2 != 0 {
        return None;
    }
    let mut env = Vec::new();
    for pair in pairs.chunks_exact(2) {
        env.push((pair[0].clone(), pair[1].clone()));
    }
    Some((slug.clone(), env))
}

/// `mech.gate keep --as <text> -- <command…>`: this process gives its two streams to the journal, takes that env, and becomes the
/// command. where a part fails it is that command all the same
pub fn become_kept(args: &[OsString]) -> i32 {
    let [flag, by, end, command @ ..] = args else {
        return CODE_UNABLE;
    };
    if flag != "--as" || end != "--" || command.is_empty() {
        return CODE_UNABLE;
    }
    let mut words = Vec::with_capacity(command.len());
    for word in command {
        words.extend(sys::kernel_text(word.as_bytes()));
    }
    let mut env = sys::own_env();
    if let Some((slug, more)) = by.to_str().and_then(kept_of) {
        for (stream, at) in [(Stream::Stdout, 1), (Stream::Stderr, 2)] {
            if let Ok(journal) = journal_of(&slug, stream) {
                sys::put_at(&journal, at);
            }
        }
        let named: Vec<(&str, &Path)> = more
            .iter()
            .flat_map(|(name, value)| [(name.as_str(), Path::new(value))])
            .collect();
        env = env_with(env, &named);
    }
    match run_as(&words, &env) {}
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::fd::AsRawFd;

    fn ask_of(trigg: &str) -> Ask {
        let line = format!(
            "--tree /t --skill skill://repo=a/role=b/skill=c --trigg {trigg} --invoke - --words -- echo"
        );
        let words: Vec<_> = line
            .split(' ')
            .flat_map(|word| [std::ffi::OsString::from(word)])
            .collect();
        crate::args::of_start(&words).expect("a start").0
    }

    #[test]
    fn a_stream_that_is_ours_to_read() {
        let outs = Outs::of(&ask_of("call"), "s", Keeps::Naught).expect("a pipe");
        assert!(outs.read.is_some_and(|fd| fd.as_raw_fd() > 2));
        assert!(outs.stderr.is_some() && outs.stdout.is_none());
        assert_eq!(outs.back, Back::No);
    }

    #[test]
    fn what_a_shell_is_told_there_and_back() {
        let env = vec![("DOCKER_HOST".to_string(), "unix:///a b\t%".to_string())];
        let text = kept_text("0a1b2c3d-1-2", &env);
        assert!(!text.contains('\n'));
        assert_eq!(kept_of(&text), Some(("0a1b2c3d-1-2".to_string(), env)));
        assert_eq!(
            kept_of(&kept_text("s", &[])),
            Some(("s".to_string(), Vec::new()))
        );
        assert_eq!(kept_of("s\tA\t."), None);
    }
}
