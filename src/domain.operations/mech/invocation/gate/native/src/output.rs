//! .what = where an invocation's own words go: to its invoker, to a pipe the gate reads, or into the person's journal
//! .why  = no one is there to read what a tick or an event prints. a file of ours would be one that no one sees fill the
//!   disk; the journal has a cap of its own, drops its oldest, and takes words after the gate is gone
#![forbid(unsafe_code)]

use std::io::{self, Write};
use std::net::Shutdown;
use std::os::fd::OwnedFd;
use std::os::unix::net::UnixStream;

use crate::args::{Ask, WordsTo};
use crate::sys;
use crate::text::TriggKind;

const JOURNAL: &str = "/run/systemd/journal/stdout";

/// what the skill gets as its stdout and its stderr: none is its invoker's own
#[derive(Default)]
pub struct Outs {
    pub stdout: Option<OwnedFd>,
    pub stderr: Option<OwnedFd>,
    /// the end that the gate reads of its stderr
    pub read: Option<OwnedFd>,
}

impl Outs {
    pub fn of(ask: &Ask, slug: &str) -> io::Result<Outs> {
        // a hook's shell has its own already, by its dispatcher
        if let WordsTo::Pipes { .. } | WordsTo::Socket(_) = ask.words {
            return Ok(Outs::default());
        }
        if matches!(ask.kind, TriggKind::Cron | TriggKind::Sock) {
            let journal = journal_of(slug).and_then(|out| Ok((out.try_clone()?, out)));
            if let Ok((stdout, stderr)) = journal {
                return Ok(Outs {
                    stdout: Some(stdout),
                    stderr: Some(stderr),
                    read: None,
                });
            }
        }
        let (read, write) = sys::pipe()?;
        Ok(Outs {
            stdout: None,
            stderr: Some(write),
            read: Some(read),
        })
    }
}

/// a stream into the journal, under the invocation's own name
fn journal_of(slug: &str) -> io::Result<OwnedFd> {
    let mut stream = UnixStream::connect(JOURNAL)?;
    // its name, no unit, priority 6, and then no to each: a level ahead of a line, to syslog, to kmsg, to the console
    stream.write_all(format!("rhachet-{slug}\n\n6\n0\n0\n0\n0\n").as_bytes())?;
    stream.shutdown(Shutdown::Read)?;
    Ok(OwnedFd::from(stream))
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
        let outs = Outs::of(&ask_of("call"), "s").expect("a pipe");
        assert!(outs.read.is_some_and(|fd| fd.as_raw_fd() > 2));
        assert!(outs.stderr.is_some() && outs.stdout.is_none());
    }
}
