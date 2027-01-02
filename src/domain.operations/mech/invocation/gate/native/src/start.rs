//! .what = `mech.gate start` and `mech.gate join`: one invocation, from the first look at its budget to the word that it is over
//! .why  = whatever fails before `began` leaves the invoker to run its skill as on a box with no gate, so no fault here ever
//!   costs anyone a call
#![forbid(unsafe_code)]

use std::ffi::OsString;
use std::fs::{self, File};
use std::os::unix::ffi::{OsStrExt, OsStringExt};
use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::admit::{Admission, Admitted, Door, Turned, Whence};
use crate::args::{Ask, How as Way, WordsTo};
use crate::ask::{self, env_with};
use crate::boxes::{self, Keeps};
use crate::budgets::{Key, Limits};
use crate::cgroup::{base_of, path_of, Node};
use crate::disk::{Disk, FenceOf, Whose};
use crate::fence::{self, Fence};
use crate::first::{exit_told, tell, turn_away, wait_asleep, First, Go, Kin, Program, HEARD};
use crate::hook::Under;
use crate::inside::{call_out, exit_told_by, Caller};
use crate::invoker::Invoker;
use crate::life::{remove_nodes, slug_of_now, Birth, BoxNow, Life, Reach, UnkeptBy};
use crate::marker::Marker;
use crate::output::{kept_text, read_back, Handed, Outs, Stream};
use crate::place::TreeDir;
use crate::procs::Proc;
use crate::ready::{keeps_of, ready, Ready};
use crate::reap::{let_go_of, put_on_record, reap, Owed};
use crate::record::{Before, By, Line, Seen};
use crate::relay::{Relay, Wards};
use crate::settle::settle_unwaited;
use crate::sums::{keep_limits, Children};
use crate::sys::{self, KernelText};
use crate::text::{path_segment, Mech, TriggKind};
use crate::watch::{watch, Eyes, Left, Loss, Subject, Tail};
use crate::words::{How, Refused, Unable, Words, CODE_REFUSED, CODE_UNABLE};

/// `args` are the words that `asked` was read from
pub fn run(asked: Option<(Ask, Way)>, args: &[OsString]) -> i32 {
    let invoker_pid = sys::parent_pid();
    let Some((ask, way)) = asked else {
        // which flags to speak by is among what couldn't be read
        Words::Stderr.unable(Unable::Flags);
        return CODE_UNABLE;
    };
    let Ok(mut words) = Words::of(ask.words) else {
        return CODE_UNABLE;
    };
    let by = std::env::var_os(ask::NAME).filter(|by| !by.is_empty());
    let ran = match (way, by) {
        (Way::Start(command), Some(by)) => {
            run_inside(&ask, args, command, invoker_pid, Path::new(&by), &mut words)
        }
        (way, _) => run_one(&ask, way, invoker_pid, &mut words),
    };
    match ran {
        Ok(code) => code,
        Err(cause) => {
            words.unable(cause);
            CODE_UNABLE
        }
    }
}

/// inside a fence no gate can write aught. what it runs keeps its invoker's own dir, the one place where it can write
fn run_inside(
    ask: &Ask,
    args: &[OsString],
    command: Vec<KernelText>,
    invoker_pid: i32,
    by: &Path,
    words: &mut Words,
) -> Result<i32, Unable> {
    let (ignored, signals) = heed_signals(invoker_pid).map_err(|_| Unable::NoStart)?;
    let program = Program {
        command,
        env: sys::own_env(),
        ignored,
        stdout: None,
        stderr: None,
        fence: None,
    };
    call_out(ask, args, program, &signals, by, words)
}

fn run_one(ask: &Ask, way: Way, invoker_pid: i32, words: &mut Words) -> Result<i32, Unable> {
    let started = sys::awake_ns();
    // whoever writes a limit beside us is waited for last, once all is said
    let mut children = Children::default();
    // a call from inside a fence is by whoever connected, never by the gate that started us for it
    let caller = match &way {
        Way::Over(socket) => Some(Caller::of(*socket).ok_or(Unable::NoStart)?),
        _ => None,
    };
    let invoker_pid = caller.as_ref().map_or(invoker_pid, |caller| caller.parent);
    // where it is says who called
    let asker = caller
        .as_ref()
        .map_or_else(sys::own_pid, |caller| caller.pid);
    let here = path_of(asker).ok_or(Unable::NoNode)?;
    let base = base_of(&here).ok_or(Unable::NoNode)?;
    let invoker = Invoker::of(&here, &base);
    if invoker.is_some() && caller.is_none() {
        leave_into_gates(&base)?;
    }
    let dir = TreeDir::made_for(&ask.tree).ok_or(Unable::NoRuntimeDir)?;
    let (kept_ignored, signals) = heed_signals(invoker_pid).map_err(|_| Unable::NoStart)?;
    let invoker_over = sys::pidfd_of(invoker_pid).ok();
    // what a dead gate left counts in a width till it is ended, so that comes first. what is owed of it is paid beside us, and
    // on past our own end
    let _ = reap(&dir, &base);

    // the hook around it, open from here on: that dir may be gone by the time we ask
    let under = ask.under.as_deref().and_then(Under::of);
    let door = Door {
        ask,
        dir: &dir,
        base: &base,
        invoker,
        signals: &signals,
        invoker_over: invoker_over.as_ref(),
        whence: if caller.is_some() {
            Whence::Fence
        } else {
            Whence::Open
        },
    };
    let turn_away = |turned: Turned, words: &mut Words, owed: Owed| {
        if let Some(under) = &under {
            under.note_stopped(&format!("refused {}", turned.cause.word()));
        }
        words.refused(turned.cause);
        leave_unrun(&way);
        words.say(&put_refused_on_record(ask, &dir, &base, &turned, owed));
        Ok(CODE_REFUSED)
    };
    let Admitted {
        budgets,
        spot,
        places,
        widths,
        waited_us,
    } = {
        let admission = door.admit(ask.within)?;
        let owed = owed_of(&admission, ask.kind);
        match admission {
            Admission::In(admitted) => admitted,
            Admission::Refused(turned) | Admission::Gone(turned) => {
                return turn_away(turned, words, owed)
            }
        }
    };
    // what broke in a box as no one looked is struck for by whoever comes by, and no one waits on that
    let broken = boxes::all_owed(&budgets, &dir.tree, &base, &ask.mech);
    if !broken.is_empty() {
        settle_unwaited(&dir, &base, &broken);
    }
    let wards = Wards {
        signals: &signals,
        invoker: invoker_over.as_ref(),
    };
    let Some(ready) = ready(ask, &dir, &base, &budgets, spot, &wards) else {
        if let Some(marker) = Marker::of(ask, &dir) {
            marker.count_refused();
        }
        let turned = Turned {
            cause: Refused::Quarantined,
            waited_us,
            limits: Limits::default(),
            at_work: None,
        };
        return turn_away(turned, words, Owed::Record);
    };
    let Ready {
        spot,
        limits,
        kept,
        mut relay,
        unkept,
        env: env_of_engines,
        mut said,
        early,
    } = ready;
    let keeps = keeps_of(ask, &budgets);
    let slug = slug_of_now();
    let node = spot.above.below(&slug);
    let own = node.below("own");
    // a box may have no limit, and be shut all the same
    let reach = if limits.has_any() || spot.sums.reaches() || kept.is_some() {
        Reach::Reached
    } else {
        Reach::Unreached
    };
    own.make_below(&base).map_err(|_| Unable::NoNode)?;
    let mut unkept: Vec<Key> = unkept;
    unkept.extend(own.limit(&limits));
    unkept.extend(keep_limits(&spot.sums, &mut children));
    let own_dir = own_dir_of(&ask.mech, &dir);
    // which files a hook was handed matters to a disk key, and to what a keeper's words are given back to
    if let Way::Join { pid, go } = &way {
        if limits.has_disk() || keeps == Keeps::Up {
            wait_asleep(*pid, go).map_err(|_| {
                remove_nodes(&node);
                Unable::NoStart
            })?;
        }
    }
    let mut disk = None;
    let mut calls = None;
    let mut temp = None;
    // one inside a fence writes in its invoker's dir, and is counted there
    if limits.has_disk() && caller.is_none() && fence::is_kept_here() {
        temp = temp_dir_in(&own_dir, &slug);
        let whose = Whose {
            ask,
            dir: &dir,
            budgets: &budgets,
            own: &own_dir,
            temp: temp.as_deref(),
            base: &base,
        };
        let handed = fence::handed_by(match &way {
            Way::Join { pid, .. } => *pid,
            _ => sys::own_pid(),
        });
        disk = Disk::of(&whose, &limits, handed).ok();
        calls = ask::Door::open(&dir, &slug).ok();
    }
    let mut unkept_by_fence = Vec::new();
    if disk.is_none() {
        match caller {
            Some(_) => unkept_by_fence.extend(limits.disk_keys()),
            None => unkept.extend(limits.disk_keys()),
        }
    }
    let actor = actor_of(ask, &dir);
    let birth = Birth {
        slug: &slug,
        ask,
        actor: actor.as_deref(),
        node: Some(&node),
        limits: &limits,
        reach,
        keeps,
        places: &places,
    };
    let life = Life::begin(&dir, &birth).map_err(|_| {
        remove_nodes(&node);
        Unable::NoRuntimeDir
    })?;
    for key in unkept {
        life.note(&["unkept", key.name()]);
    }
    for key in unkept_by_fence {
        life.note(&["unkept", key.name(), "fence"]);
    }
    let undo = |cause: Unable| {
        remove_nodes(&node);
        if let Some(temp) = &temp {
            let _ = fs::remove_dir_all(temp);
        }
        life.forget_now();
        cause
    };

    // one that hasn't begun ends with its invoker. from here on, whoever comes next sees its file
    let is_asked_still = match &caller {
        Some(caller) => caller.is_there(),
        None => sys::parent_pid() == invoker_pid,
    };
    if !is_asked_still {
        undo(Unable::NoStart);
        leave_unrun(&way);
        return Ok(CODE_UNABLE);
    }
    let kin = match &way {
        Way::Start(_) => Kin::Child,
        Way::Join { .. } | Way::Over(_) => Kin::Peer,
    };
    // asleep, a rule's shell is its dispatcher still, by its command line
    let dispatcher = match &way {
        Way::Join { pid, .. } => Proc::of(*pid),
        _ => None,
    };
    let outs = Outs::of(ask, &slug, keeps).map_err(|_| undo(Unable::NoStart))?;
    let mut handed = None;
    let before = Before::of(&spot.sums.at, widths);

    // its clock is set before it can run a line. were it set after, a busy box would leave part of its time uncounted
    let began = sys::awake_ns();
    let begun = match way {
        Way::Start(command) => {
            let (hears, fence) = match &disk {
                Some(disk) => sys::socket_pair()
                    .and_then(|(hears, tell)| {
                        let fence = Fence {
                            own: own_dir.clone(),
                            handed: disk.handed()?,
                            tell,
                        };
                        Ok((Some(hears), Some(fence)))
                    })
                    .map_err(|_| undo(Unable::NoStart))?,
                None => (None, None),
            };
            let program = Program {
                command,
                env: env_of(
                    &own_dir,
                    temp.as_deref(),
                    calls.as_ref().and_then(|calls| Some(calls.path.as_path())),
                    &env_of_engines,
                ),
                ignored: kept_ignored,
                stdout: outs.stdout,
                stderr: outs.stderr,
                fence,
            };
            words.began(&slug);
            life.note(&["began"]);
            let first = First::start(&own, &program);
            // our own end of its socket goes with it, so one that ends with no word is heard as none
            drop(program);
            if let (Some(hears), Some(counter)) = (hears, &mut disk) {
                if let Some(asks) = fence::asks_of(&hears) {
                    counter.heed(asks);
                }
            }
            first.and_then(|first| Ok((first, None)))
        }
        // `began` is for the dispatcher and `go` for the rule, in that order: were we to die between the two, no one else
        // would run it
        Way::Join { pid, go } => {
            let first = First::join(&own, pid).map_err(|_| undo(Unable::NoStart))?;
            words.began(&slug);
            // its file says so after the word: with no such line, no one was told, and that shell is the dispatcher's to run
            life.note(&["began"]);
            let by_name;
            let word = match (&disk, &calls, keeps) {
                (Some(_), Some(calls), _) => Go::Fenced(&calls.path),
                (_, _, Keeps::Up) => {
                    // with no socket of ours it connects to none, and keeps its dispatcher's files
                    handed = Handed::of(pid, &dir, &slug).ok();
                    let by = handed.as_ref().map_or(Path::new(""), Handed::path);
                    by_name = kept_text(&slug, by, &env_of_engines);
                    Go::Kept(&by_name)
                }
                _ => Go::Go,
            };
            tell(&go, word).and_then(|go| Ok((first, Some(go))))
        }
        Way::Over(_) => {
            // that word lets it go, and no one waits on our own streams
            let first = First::join(&own, asker).map_err(|_| undo(Unable::NoStart))?;
            life.note(&["began"]);
            words.began(&slug);
            Ok((first, None))
        }
    };
    let Ok((first, go)) = begun else {
        // it has said `began`, so no one else may run it. its file stays, for whoever comes next to put it on record as lost
        node.kill();
        return Ok(CODE_UNABLE);
    };
    if kin == Kin::Child {
        // a gate may outlive its invoker, and `$(rhx a)` waits till each end of its stdout is closed
        let _ = let_go_of(&[0, 1]);
    }
    // whoever pressed a key as we waited meant this one, which was no process yet. from us, it is passed on
    for signal in early {
        sys::signal_to(sys::own_pid(), signal);
    }

    // what its event has left goes by the gate's own start, so the wait for room is in it
    let within = ask.within.and_then(|span| {
        Some(span.saturating_sub(Duration::from_nanos(sys::awake_ns() - started)))
    });
    let span = [ask.timeout, within].into_iter().flatten().min();
    let subject = Subject {
        node,
        own,
        limits,
        reach,
        life,
        keeps,
        kept,
        sums: &spot.sums,
        began,
        span,
        shell: ask.shell.as_deref(),
        dispatcher,
    };
    let stderr = outs.read.and_then(|from| Some(Tail::of(from)));
    let mut eyes = Eyes {
        signals: &signals,
        invoker: invoker_over.as_ref(),
        under: under.as_ref(),
        first,
        stderr,
        places,
        disk,
        door: calls,
    };
    let Ok(outcome) = watch(&subject, &mut eyes) else {
        subject.node.kill();
        return Ok(CODE_UNABLE);
    };
    drop(go);
    if let Some(relay) = &mut relay {
        relay.tell_over();
    }
    if let Some(kept) = &subject.kept {
        if outcome.how != How::Ended {
            kept.calls(&slug).kill();
        }
        if outcome.how == How::BoxKill {
            settle_unwaited(&dir, &base, &[kept.job()]);
        }
    }
    let on_disk = eyes.disk.take().and_then(|disk| {
        if disk.fence() == FenceOf::On {
            return Some(disk.seen(outcome.wall_us));
        }
        // it put none on, so no write of it was ever counted
        for key in subject.limits.disk_keys() {
            subject.life.note(&["unkept", key.name()]);
        }
        None
    });
    eyes.door = None;
    let told = subject.life.told();
    let report = Seen {
        slug: &slug,
        told: &told,
        own: &subject.own,
        sums: Some(&spot.sums.at),
        wall_us: Some(outcome.wall_us),
        before: Some(&before),
        disk: on_disk.as_ref(),
        away: outcome.away,
        kept: subject.kept.as_ref().and_then(|kept| Some(&kept.node)),
    }
    .report();
    subject.life.note(&["over"]);
    remove_nodes(&subject.node);
    if let Some(kept) = &subject.kept {
        kept.calls(&slug).remove();
    }
    if let Some(handed) = handed {
        handed.give_back(&slug);
    }
    if let Some(temp) = temp {
        let _ = fs::remove_dir_all(temp);
    }
    if let (Some(under), true) = (&under, !matches!(outcome.how, How::Ended | How::TimedOut)) {
        under.note_stopped(&outcome.how.line());
    }
    if outcome.how != How::Ended {
        words.exit(outcome.code);
    }
    words.over(outcome.how);
    if let Some(tail) = eyes.stderr.take() {
        words.err(&tail.last());
    }
    if let (Some(into), true) = (&outs.back, outcome.code != 0) {
        words.err(&read_back(&slug, Stream::Stderr, into));
    }
    let exit = match (kin, outcome.how) {
        (Kin::Peer, How::Ended) => match ask.words {
            WordsTo::Socket(socket) => exit_told_by(socket),
            _ => exit_told(invoker_over.as_ref()),
        },
        _ => Some(outcome.code),
    };
    let line = Line {
        slug: &slug,
        dir: &dir,
        told: &told,
        ended_ns: Some(outcome.ended_ns),
        exit,
        loss: outcome.loss,
        waited_us: Some(waited_us),
        report: Some(report),
        by: By::Gate,
    }
    .text();
    // what a keeper left outside of any box is told of; and why its box was shut
    let is_told = reach == Reach::Reached || keeps == Keeps::Up;
    let owed = match (outcome.how, outcome.left) {
        (How::Ended, Left::Some) if is_told => Owed::Settler,
        (How::Interrupted, _) if told.box_now == BoxNow::Shut => Owed::Settler,
        // whoever wrote that key counts on it, so a person is told that this box did not keep it
        _ if told.unkept_by == Some(UnkeptBy::Box) => Owed::Settler,
        (How::Ended | How::Interrupted | How::TimedOut, _) => Owed::Record,
        _ => Owed::Settler,
    };
    let wanted = door.wanted_after(&slug, &spot);
    said.extend(relay.map_or_else(Vec::new, Relay::last_said));
    for text in said {
        words.say(&text);
    }
    words.say(&put_on_record(
        subject.life,
        &slug,
        &dir,
        &base,
        &line,
        owed,
        wanted,
    ));
    Ok(exit.unwrap_or(outcome.code))
}

/// calls are the lane that a skill's own width is for, so one that found it full may be a strike. one whose asker let go of it
/// first is none: that width was never judged full
fn owed_of(admission: &Admission, kind: TriggKind) -> Owed {
    match (admission, kind) {
        (Admission::Refused(turned), TriggKind::Call) if turned.cause == Refused::SkillFull => {
            Owed::Settler
        }
        _ => Owed::Record,
    }
}

/// naught of it began, and it is told as any other: who asked, for what, and why not
fn put_refused_on_record(
    ask: &Ask,
    dir: &TreeDir,
    base: &Path,
    turned: &Turned,
    owed: Owed,
) -> String {
    let slug = slug_of_now();
    let actor = actor_of(ask, dir);
    let begun = Life::begin(
        dir,
        &Birth {
            slug: &slug,
            ask,
            actor: actor.as_deref(),
            node: None,
            limits: &turned.limits,
            reach: Reach::Reached,
            keeps: Keeps::Naught,
            places: &[],
        },
    );
    let Ok(life) = begun else {
        return String::new();
    };
    life.note(&["refused", turned.cause.word()]);
    life.figure("broke.proc.width", turned.at_work);
    let line = Line {
        slug: &slug,
        dir,
        told: &life.told(),
        ended_ns: None,
        exit: None,
        loss: Loss::None,
        waited_us: Some(turned.waited_us),
        report: None,
        by: By::Gate,
    }
    .text();
    put_on_record(life, &slug, dir, base, &line, owed, None)
}

/// a hook's shell that sleeps still is told that it won't run. a program of ours never began
fn leave_unrun(way: &Way) {
    if let Way::Join { pid, go } = way {
        turn_away(go, *pid);
    }
}

/// a gate that began inside an invocation leaves it: it is to say how that ended, and spends none of its budget
pub fn leave_into_gates(base: &Path) -> Result<(), Unable> {
    let gates = Node(base.join("rhachet.gates"));
    gates.make_below(base).map_err(|_| Unable::NoNode)?;
    gates.adopt(sys::own_pid()).map_err(|_| Unable::NoNode)
}

/// block those we read, and leave each that the invoker chose to ignore, as `nohup` does, ignored here and below
fn heed_signals(invoker_pid: i32) -> std::io::Result<(Vec<i32>, File)> {
    let status = fs::read_to_string(format!("/proc/{invoker_pid}/status")).unwrap_or_default();
    let mask = status
        .lines()
        .find_map(|line| line.strip_prefix("SigIgn:"))
        .and_then(|mask| u64::from_str_radix(mask.trim(), 16).ok())
        .unwrap_or(0);
    let is_ignored = |signal: &i32| mask & (1 << (signal - 1)) != 0;
    let (ignored, heard): (Vec<i32>, Vec<i32>) = HEARD.iter().partition(|signal| {
        // to stop and to go on are the terminal's, whatever node made of them
        matches!(**signal, libc::SIGINT | libc::SIGTERM | libc::SIGHUP) && is_ignored(signal)
    });
    for &signal in &ignored {
        sys::ignore(signal);
    }
    // an invoker that is gone costs a failed write, and a terminal in other hands costs no stop
    for signal in [libc::SIGPIPE, libc::SIGTTOU, libc::SIGTTIN] {
        sys::ignore(signal);
    }
    Ok((ignored, sys::signals_as_file(&heard)?))
}

/// the one dir that a skill writes in, there before it starts
fn own_dir_of(mech: &Mech, dir: &TreeDir) -> PathBuf {
    let own = own_path_of(mech, dir);
    let _ = fs::create_dir_all(&own);
    own
}

pub fn own_path_of(mech: &Mech, dir: &TreeDir) -> PathBuf {
    dir.tree
        .join(".agent/.cache")
        .join(format!("repo={}", mech.repo))
        .join(format!("role={}", mech.role))
        .join(&mech.own)
}

/// where it has its temp files, since a fence leaves it no other place. they are gone as it is over
pub fn temp_path_of(own_dir: &Path, slug: &str) -> PathBuf {
    own_dir.join(".temp").join(slug)
}

fn temp_dir_in(own_dir: &Path, slug: &str) -> Option<PathBuf> {
    let temp = temp_path_of(own_dir, slug);
    fs::create_dir_all(&temp).ok()?;
    Some(temp)
}

/// the env it was called with, its own dir, and our stand-ins ahead on the `PATH`
/// and what a keeper's engines are to be found by
fn env_of(
    own_dir: &Path,
    temp: Option<&Path>,
    calls: Option<&Path>,
    engines: &[(String, String)],
) -> Vec<KernelText> {
    let refuse = std::env::current_exe()
        .ok()
        .and_then(|gate| Some(gate.parent()?.join("mech.refuse")))
        .filter(|refuse| refuse.is_dir());
    let path = refuse.and_then(|refuse| Some(path_with(&refuse, std::env::var_os("PATH")?)));
    let named = [
        ("RHACHET_MECH_DIR", Some(own_dir)),
        ("TMPDIR", temp),
        (ask::NAME, calls),
        (
            "PATH",
            path.as_deref().and_then(|path| Some(Path::new(path))),
        ),
    ];
    let mut named: Vec<(&str, &Path)> = named
        .into_iter()
        .filter_map(|(name, value)| Some((name, value?)))
        .collect();
    for (name, value) in engines {
        named.push((name, Path::new(value)));
    }
    env_with(sys::own_env(), &named)
}

fn path_with(refuse: &Path, path: OsString) -> OsString {
    let first = refuse.as_os_str().as_bytes();
    if path
        .as_bytes()
        .split(|byte| *byte == b':')
        .any(|dir| dir == first)
    {
        return path;
    }
    OsString::from_vec([first, b":", path.as_bytes()].concat())
}

/// the actor of a clone, by whose dir that clone is in
fn actor_of(ask: &Ask, dir: &TreeDir) -> Option<String> {
    let clone = format!("serial={}", path_segment(ask.clone.as_deref()?));
    let actors = fs::read_dir(dir.tree.join(".agent/.actors")).ok()?;
    actors
        .flatten()
        .find(|actor| actor.path().join("clones").join(&clone).is_dir())
        .and_then(|actor| actor.file_name().into_string().ok())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_strike_is_for_a_call_that_was_refused() {
        let turned = |cause: Refused| Turned {
            cause,
            waited_us: 0,
            limits: Limits::default(),
            at_work: Some(1),
        };
        let full = || turned(Refused::SkillFull);
        let refused = Admission::Refused(full());
        assert_eq!(owed_of(&refused, TriggKind::Call), Owed::Settler);
        assert_eq!(owed_of(&refused, TriggKind::Hook), Owed::Record);
        // a ctrl-c, as it looked again at a place that a peer had for an instant
        let gone = Admission::Gone(full());
        assert_eq!(owed_of(&gone, TriggKind::Call), Owed::Record);
        let of_role = Admission::Refused(turned(Refused::RoleFull));
        assert_eq!(owed_of(&of_role, TriggKind::Call), Owed::Record);
    }

    #[test]
    fn a_stand_in_is_ahead_once() {
        let refuse = Path::new("/r/bin/mech.refuse");
        let once = path_with(refuse, OsString::from("/usr/bin:/bin"));
        assert_eq!(once, "/r/bin/mech.refuse:/usr/bin:/bin");
        assert_eq!(path_with(refuse, once.clone()), once);
    }
}
