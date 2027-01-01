//! .what = rhachet's other program, started for one job beside the gate: a compile, a settle, a slice, or a keeper's relay
//! .why  = what is rare may cost a start of bun. what every invocation does may not, so the gate does that itself
#![forbid(unsafe_code)]

use std::fs::File;
use std::io::{self, Read, Seek, Write};
use std::os::fd::{AsRawFd, OwnedFd};
use std::os::unix::ffi::OsStrExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;

use crate::first::heed_as_new;
use crate::life::line_of;
use crate::limits;
use crate::place::{dir_at, lock_file_at, TreeDir};
use crate::reap::let_go_of;
use crate::start::leave_into_gates;
use crate::sys;
use crate::text::fnv64_hex;

/// one line of what a settler is to do, by a word first
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Job {
    /// that one's strike, its marker, its record, and its text, by its file
    Invocation(String),
    /// the widths that have room and a name that waits for it
    Awake(Vec<String>),
    /// what broke in the box of that keeper, and was read by no one yet
    Kills(String),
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
            Job::Kills(skill) => line_of(&["kills", skill]),
            Job::Ledger => line_of(&["ledger"]),
        }
    }
}

fn text_of(jobs: &[Job]) -> String {
    let mut text = String::new();
    for job in jobs {
        text.push_str(&job.line());
    }
    text
}

/// what it came to: its text for a person, where it ended well
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Settled {
    Done(String),
    /// it isn't there, it failed, or its time ran out
    Not,
}

/// each job that a caller waits on. what no caller needs to, the settler hands back, and the next one does that on its own
pub fn settle(dir: &TreeDir, base: &Path, jobs: &[Job]) -> Settled {
    let settled = run_peer(
        &dir.tree,
        &["mech", "settle"],
        &text_of(jobs),
        limits::SETTLE_WALL.span(),
    );
    let Settled::Done(said) = settled else {
        return Settled::Not;
    };
    let (text, handed) = parts_of(&said);
    // by no lock: one that is at the same box now may have read it before this one's quarantine
    if !handed.is_empty() {
        start_unwaited(dir, base, handed, None);
    }
    Settled::Done(text.to_string())
}

/// what a settler says: its text for a person, and after a NUL the jobs it hands back, as `asMechSettlerSaid` writes them
fn parts_of(said: &str) -> (&str, &str) {
    said.split_once('\0').unwrap_or((said, ""))
}

pub fn compile(tree: &Path) -> Settled {
    run_peer(tree, &["mech", "compile"], "", limits::SETTLE_WALL.span())
}

/// have systemd make these slices of that worktree's sums, or limit them anew
pub fn slice(tree: &Path, names: &[String]) -> Settled {
    let mut words = vec!["mech", "slice", "--slice"];
    words.extend(names.iter().flat_map(|name| [name.as_str()]));
    run_peer(tree, &words, "", limits::SLICE_WAIT.span())
}

/// the same as `settle`, by one that no one waits on: it may take seconds, and outlives this gate. a second one with the same
/// jobs is over at once, as the first is at them
pub fn settle_unwaited(dir: &TreeDir, base: &Path, jobs: &[Job]) {
    let text = text_of(jobs);
    let name = fnv64_hex(format!("settle {text}").as_bytes());
    start_unwaited(dir, base, &text, Some(&name));
}

/// have a peer's event asked again, by one that no one waits on. by no lock: a name that is left once the first wake has read
/// them would be asked by no one
pub fn wake_unwaited(dir: &TreeDir, base: &Path, wanted: &Job) {
    start_unwaited(dir, base, &wanted.line(), None);
}

fn start_unwaited(dir: &TreeDir, base: &Path, text: &str, once_by: Option<&str>) {
    let locks = dir.locks();
    let _ = sys::fork_keeping(&[], || {
        let mut lock = None;
        if let Some(name) = once_by {
            let file = dir_at(&locks).and_then(|()| lock_file_at(&locks.join(name)));
            lock = file.ok().filter(|file| sys::try_lock(file));
            if lock.is_none() {
                return 0;
            }
        }
        let said = sys::file_in_ram().and_then(|mut file| {
            file.write_all(text.as_bytes())?;
            file.rewind()?;
            Ok(file)
        });
        let Ok(said) = said else { return 1 };
        let _ = let_go_of(&[1, 2]);
        sys::put_at(&said, 0);
        drop(said);
        // open in that program too, so the lock goes as it does
        if let Some(lock) = &lock {
            sys::put_at(lock, 3);
        }
        become_peer(&dir.tree, base, &["mech", "settle"])
    });
}

/// it is beside this one
fn peer() -> Option<PathBuf> {
    let gate = std::env::current_exe().ok()?;
    let entry = gate.parent()?.join("run.bun.rhachet-roles.bc");
    entry.is_file().then_some(entry)
}

/// this process, a child of ours, becomes that program: in the gates' own node, by no terminal, each signal as it is for any
/// program. what comes back is the exit where it can't
pub fn become_peer(tree: &Path, base: &Path, words: &[&str]) -> i32 {
    let Some(entry) = peer() else { return 127 };
    sys::leave_terminal();
    let _ = leave_into_gates(base);
    if std::env::set_current_dir(tree).is_err() {
        return 1;
    }
    heed_as_new(&[]);
    let mut command = Vec::with_capacity(words.len() + 1);
    command.extend(sys::kernel_text(entry.as_os_str().as_bytes()));
    for word in words {
        command.extend(sys::kernel_text(word.as_bytes()));
    }
    sys::become_program(&command, &sys::own_env());
    127
}

fn run_peer(tree: &Path, words: &[&str], input: &str, wall: Duration) -> Settled {
    let Some(entry) = peer() else {
        return Settled::Not;
    };
    let mut command = Command::new(entry);
    command.args(words).current_dir(tree);
    match run_within(command, input, wall) {
        Ok(said) => Settled::Done(String::from_utf8_lossy(&said).into_owned()),
        Err(_) => Settled::Not,
    }
}

/// all that a program says on its stdout, where it ends well in time. its words are read by a pipe, never passed on by it: the
/// gate alone speaks to its invoker
pub fn run_within(mut command: Command, input: &str, wall: Duration) -> io::Result<Vec<u8>> {
    let mut child = command
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()?;
    let until = sys::awake_ns() + wall.as_nanos() as u64;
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
    match child.wait()?.success() {
        true => Ok(said),
        false => Err(io::ErrorKind::Other.into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// `asMechSettleJobs.integration.test.ts` reads this same list, and the dispatcher's own lines are judged by it too
    #[test]
    fn each_job_is_one_that_typescript_knows() {
        let jobs = [
            Job::Invocation("0a1b2c3d-123-42".to_string()),
            Job::Awake(vec!["repo".to_string(), "role/a\tb".to_string()]),
            Job::Kills("skill://repo=a/role=b/skill=c".to_string()),
            Job::Ledger,
        ];
        // a job that is new here has no build till it is named, and so goes on the list too
        for job in &jobs {
            match job {
                Job::Invocation(_) | Job::Awake(_) | Job::Kills(_) | Job::Ledger => {}
            }
        }
        let listed = include_str!("../../../../../../.test/assets/mech/settleJobs.tsv");
        let mut wanted = String::new();
        for case in listed.lines().filter(|line| line.starts_with("gate\t")) {
            let line = case.split('\t').nth(2).expect("its line");
            wanted.push_str(&line.replace("<tab>", "\t"));
            wanted.push('\n');
        }
        assert_eq!(text_of(&jobs), wanted);
    }

    /// `asMechSettlerSaid.test.ts` has the same words
    #[test]
    fn what_is_handed_back_is_no_text_for_a_person() {
        let handed = "kills\tskill://repo=a/role=b/skill=c\nledger\n";
        let said = format!("ended at its budget\n\0{handed}");
        assert_eq!(parts_of(&said), ("ended at its budget\n", handed));
        assert_eq!(parts_of("all of it\n"), ("all of it\n", ""));
        assert_eq!(parts_of("\0ledger\n"), ("", "ledger\n"));
    }

    #[test]
    fn a_program_that_is_late_is_ended() {
        let sleep = || {
            let mut command = Command::new("sleep");
            command.arg("5");
            command
        };
        let began = sys::awake_ns();
        assert!(run_within(sleep(), "", Duration::from_millis(50)).is_err());
        assert!(sys::awake_ns() - began < 2_000_000_000);
        let mut echo = Command::new("echo");
        echo.arg("hi");
        let said = run_within(echo, "", Duration::from_secs(5)).expect("a word");
        assert_eq!(said, b"hi\n");
    }
}
