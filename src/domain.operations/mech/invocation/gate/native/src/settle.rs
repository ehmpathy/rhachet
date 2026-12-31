//! .what = rhachet's other program, started for one of its two jobs beside the gate: a compile, or a settle
//! .why  = what is rare may cost a start of bun. what every invocation does may not, so the gate does that itself
#![forbid(unsafe_code)]

use std::fs::File;
use std::io::{Read, Write};
use std::os::fd::{AsRawFd, OwnedFd};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;

use crate::life::line_of;
use crate::limits;
use crate::sys;

/// one line of what a settler is to do, by a word first
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Job {
    /// that one's strike, its marker, its record, and its text, by its file
    Invocation(String),
    /// the widths that have room and a name that waits for it
    Awake(Vec<String>),
    /// the day's file is new, or past one more part: is the ledger within its size?
    Ledger,
}

impl Job {
    fn line(&self) -> String {
        match self {
            Job::Invocation(slug) => line_of(&["invocation", slug]),
            Job::Awake(widths) => {
                let mut fields = vec!["awake"];
                fields.extend(widths.iter().flat_map(|width| [width.as_str()]));
                line_of(&fields)
            }
            Job::Ledger => line_of(&["ledger"]),
        }
    }
}

/// what it came to: its text for a person, where it ended well
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Settled {
    Done(String),
    /// it isn't there, it failed, or its time ran out
    Not,
}

pub fn settle(tree: &Path, jobs: &[Job]) -> Settled {
    let mut text = String::new();
    for job in jobs {
        text.push_str(&job.line());
    }
    run_peer(tree, &["mech", "settle"], &text)
}

pub fn compile(tree: &Path) -> Settled {
    run_peer(tree, &["mech", "compile"], "")
}

/// it is beside this one
fn peer() -> Option<PathBuf> {
    let gate = std::env::current_exe().ok()?;
    let entry = gate.parent()?.join("run.bun.rhachet-roles.bc");
    entry.is_file().then_some(entry)
}

/// its words are read by a pipe, never passed on by it: the gate alone speaks to its invoker
fn run_peer(tree: &Path, words: &[&str], input: &str) -> Settled {
    let Some(entry) = peer() else {
        return Settled::Not;
    };
    let started = Command::new(entry)
        .args(words)
        .current_dir(tree)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn();
    let Ok(mut child) = started else {
        return Settled::Not;
    };
    let until = sys::awake_ns() + limits::SETTLE_WALL.span().as_nanos() as u64;
    let left = || Duration::from_nanos(until.saturating_sub(sys::awake_ns()));

    // some jobs' names are all that is ever in it, so it fits in the pipe
    if let Some(mut stdin) = child.stdin.take() {
        let _ = stdin.write_all(input.as_bytes());
    }
    let mut said = Vec::new();
    if let Some(stdout) = child.stdout.take() {
        let mut from = File::from(OwnedFd::from(stdout));
        sys::never_wait_on(&from);
        while sys::wait_any(&[(from.as_raw_fd(), sys::READABLE)], Some(left()))[0] {
            let mut part = [0; 65_536];
            match from.read(&mut part) {
                Ok(0) | Err(_) => break,
                Ok(count) => said.extend_from_slice(&part[..count]),
            }
        }
    }
    let is_over = sys::pidfd_of(child.id() as i32)
        .is_ok_and(|over| sys::wait_any(&[(over.as_raw_fd(), sys::READABLE)], Some(left()))[0]);
    if !is_over {
        let _ = child.kill();
    }
    match child.wait() {
        Ok(status) if status.success() => {
            Settled::Done(String::from_utf8_lossy(&said).into_owned())
        }
        _ => Settled::Not,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_job_per_line() {
        assert_eq!(
            Job::Invocation("0a1b2c3d-1-2".to_string()).line(),
            "invocation\t0a1b2c3d-1-2\n"
        );
        assert_eq!(
            Job::Awake(vec!["repo".to_string(), "a\tb".to_string()]).line(),
            "awake\trepo\ta%09b\n"
        );
    }
}
