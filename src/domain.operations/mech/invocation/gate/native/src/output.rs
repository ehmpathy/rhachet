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
use std::os::fd::{AsRawFd, OwnedFd};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::net::UnixStream;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;

use crate::args::{Ask, WordsTo};
use crate::ask::{env_with, Door};
use crate::boxes::Keeps;
use crate::first::run_as;
use crate::limits;
use crate::place::TreeDir;
use crate::settle::run_within;
use crate::sys;
use crate::text::{life_field, life_text, TriggKind};
use crate::words::CODE_UNABLE;

const JOURNAL: &str = "/run/systemd/journal/stdout";
/// how far apart the journal is asked whether our last line is there yet
const ASK_AGAIN: Duration = Duration::from_millis(20);
/// how long it has to get there. a journal at its own limit of lines drops it, and then what is there by now is what's told
const END_WAIT: Duration = Duration::from_secs(2);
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
    /// its stream into the journal, where its words are read back from there for whoever called
    pub back: Option<OwnedFd>,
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
            let journal =
                journal_of(slug, Stream::Stderr).and_then(|out| Ok((out.try_clone()?, out)));
            if let Ok((back, stderr)) = journal {
                return Ok(Outs {
                    stderr: Some(stderr),
                    back: Some(back),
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

/// the last that an invocation said into that stream. the journal may be behind, and no one but root may bid it catch up
/// (`journalctl --sync`: its socket is mode 0600). but it reads each stream in order, so the gate says a last line of its own into
/// this one: once that line is there, all that was said before it is too
pub fn read_back(slug: &str, stream: Stream, into: &OwnedFd) -> Vec<u8> {
    let end = format!("{slug} is over");
    let until = sys::awake_ns() + END_WAIT.as_nanos() as u64;
    let left = || Duration::from_nanos(until.saturating_sub(sys::awake_ns()));
    // what its keeper left up may have that stream full
    if sys::wait_any(&[(into.as_raw_fd(), sys::WRITABLE)], Some(left()))[0] {
        let _ = sys::send(into, format!("\n{end}\n").as_bytes());
    }
    loop {
        let mut ask = Command::new("journalctl");
        ask.args(["--user", "--no-pager", "--quiet", "--output", "cat"])
            .args(["--lines", LINES_MOST, "--identifier"])
            .arg(identifier(slug, stream));
        let Ok(said) = run_within(ask, "", END_WAIT) else {
            return Vec::new();
        };
        if let Some(said) = ahead_of(&said, &end) {
            return last_of(said);
        }
        if left().is_zero() {
            return last_of(&said);
        }
        sys::wait_any(&[], Some(ASK_AGAIN));
    }
}

/// what was said ahead of that line; none where it isn't there
fn ahead_of<'a>(said: &'a [u8], end: &str) -> Option<&'a [u8]> {
    let mut at = 0;
    for line in said.split_inclusive(|byte| *byte == b'\n') {
        if line.strip_suffix(b"\n") == Some(end.as_bytes()) {
            return Some(&said[..at]);
        }
        at += line.len();
    }
    None
}

fn last_of(said: &[u8]) -> Vec<u8> {
    let over = said
        .len()
        .saturating_sub(limits::STDERR_KEPT.count as usize);
    said[over..].to_vec()
}

/// the two files of a hook's shell, open before it goes: its dispatcher reads them once its gate has said how that went
pub struct Handed {
    files: Vec<(Stream, File)>,
    door: Door,
}

impl Handed {
    pub fn of(pid: i32, dir: &TreeDir, slug: &str) -> io::Result<Handed> {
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
        let door = Door::open(dir, slug)?;
        Ok(Handed { files, door })
    }

    /// where that shell hands over its two streams
    pub fn path(&self) -> &Path {
        &self.door.path
    }

    /// what it said into the journal, where it would have been with no gate. one that handed none over wrote into its files
    pub fn give_back(self, slug: &str) {
        let Some(shell) = self.door.came() else {
            return;
        };
        for stream in [Stream::Stdout, Stream::Stderr] {
            let Some(into) = sys::take_handed(&shell) else {
                return;
            };
            for (_, file) in self.files.iter().filter(|(of, _)| *of == stream) {
                let _ = (&*file).write_all(&read_back(slug, stream, &into));
            }
        }
    }
}

/// a hook's shell opens both of its streams into the journal, and its gate has each too, by that socket: both, or neither
fn hand_streams(slug: &str, by: &Path) -> io::Result<[OwnedFd; 2]> {
    let streams = [
        journal_of(slug, Stream::Stdout)?,
        journal_of(slug, Stream::Stderr)?,
    ];
    let gate = sys::socket_unconnected()?;
    sys::connect(&gate, by)?;
    for stream in &streams {
        sys::hand_over(&gate, stream)?;
    }
    Ok(streams)
}

/// all that a hook's shell is told as it is to go and leave aught up: its name, where it hands its streams over, and each name of
/// its env with its value. a last field that says naught is there for a shell that cuts what is blank at the end
pub fn kept_text(slug: &str, by: &Path, env: &[(String, String)]) -> String {
    let mut fields = vec![life_field(slug), life_field(&by.to_string_lossy())];
    for (name, value) in env {
        fields.extend([life_field(name), life_field(value)]);
    }
    fields.push(".".to_string());
    fields.join("\t")
}

#[derive(Debug, PartialEq, Eq)]
struct KeptAs {
    slug: String,
    by: PathBuf,
    env: Vec<(String, String)>,
}

fn kept_of(text: &str) -> Option<KeptAs> {
    let fields: Vec<String> = text
        .split('\t')
        .flat_map(|field| [life_text(field)])
        .collect();
    let [slug, by, pairs @ .., end] = &fields[..] else {
        return None;
    };
    if end != "." || pairs.len() % 2 != 0 {
        return None;
    }
    let mut env = Vec::new();
    for pair in pairs.chunks_exact(2) {
        env.push((pair[0].clone(), pair[1].clone()));
    }
    Some(KeptAs {
        slug: slug.clone(),
        by: PathBuf::from(by),
        env,
    })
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
    if let Some(kept) = by.to_str().and_then(kept_of) {
        if let Ok([stdout, stderr]) = hand_streams(&kept.slug, &kept.by) {
            sys::put_at(&stdout, 1);
            sys::put_at(&stderr, 2);
        }
        let named: Vec<(&str, &Path)> = kept
            .env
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
    fn all_that_was_said_is_read_back() {
        let mut lines = String::new();
        for line in 0..1000 {
            lines.push_str(&format!("wave {line}\n"));
        }
        // the journal reads each in its turn, so it is behind on most of them as they are asked for
        let mut lost = Vec::new();
        std::thread::scope(|all| {
            let mut each = Vec::new();
            for at in 0..12 {
                let lines = &lines;
                each.push(all.spawn(move || {
                    let slug = format!("said-{}-{at}", sys::own_pid());
                    let into = journal_of(&slug, Stream::Stderr).expect("a stream");
                    sys::send(&into, lines.as_bytes()).expect("said");
                    lines.len() - read_back(&slug, Stream::Stderr, &into).len()
                }));
            }
            lost.extend(each.into_iter().flat_map(|one| one.join().ok()));
        });
        assert_eq!(lost, [0; 12]);
    }

    #[test]
    fn a_stream_that_is_ours_to_read() {
        let outs = Outs::of(&ask_of("call"), "s", Keeps::Naught).expect("a pipe");
        assert!(outs.read.is_some_and(|fd| fd.as_raw_fd() > 2));
        assert!(outs.stderr.is_some() && outs.stdout.is_none());
        assert!(outs.back.is_none());
    }

    #[test]
    fn what_a_shell_is_told_there_and_back() {
        let env = vec![("DOCKER_HOST".to_string(), "unix:///a b\t%".to_string())];
        let text = kept_text("0a1b2c3d-1-2", Path::new("/run/a b"), &env);
        assert!(!text.contains('\n'));
        assert_eq!(
            kept_of(&text),
            Some(KeptAs {
                slug: "0a1b2c3d-1-2".to_string(),
                by: PathBuf::from("/run/a b"),
                env,
            })
        );
        assert!(
            kept_of(&kept_text("s", Path::new("/s"), &[])).is_some_and(|kept| kept.env.is_empty())
        );
        assert_eq!(kept_of("s\t/s\tA\t."), None);
    }

    #[test]
    fn what_was_said_ahead_of_the_end() {
        assert_eq!(
            ahead_of(b"a\ns is over\nlater\n", "s is over"),
            Some(&b"a\n"[..])
        );
        assert_eq!(ahead_of(b"s is over\n", "s is over"), Some(&b""[..]));
        // said as a part of a line, it is no end
        assert_eq!(ahead_of(b"a\nso s is over\n", "s is over"), None);
    }
}
