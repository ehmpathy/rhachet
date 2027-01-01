//! .what = put an invocation on record, and take its file away: one of this gate's own, or one whose gate died
//! .why  = its file goes only once all that is owed of it was paid. a file that is there still is what the next gate pays by
#![forbid(unsafe_code)]

use std::ffi::OsString;
use std::fs::{self, File};
use std::io::Write;
use std::path::Path;

use crate::ask;
use crate::boxes::box_around;
use crate::cgroup::{base_of, path_of, Node};
use crate::invoker::{Invoker, Sums};
use crate::json;
use crate::life::{all_dead, remove_nodes, Dead, Life, Stage, Told};
use crate::limits;
use crate::place::{dir_at, taken_is_fine, TreeDir};
use crate::record::{append, By, Line, Seen, Written};
use crate::settle::{settle, settle_unwaited, Job, Settled};
use crate::start::{leave_into_gates, own_path_of, temp_path_of};
use crate::sys;
use crate::text::{path_segment, Mech};
use crate::watch::Loss;
use crate::width::wanted_after;
use crate::words::CODE_UNABLE;

/// who is to write the line: a strike, a text for a person, and a quarantine are all a settler's
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Owed {
    /// its record, and naught else
    Record,
    Settler,
}

/// the line of an invocation of ours, and what else is to be done now that it is over. what comes back is for a person to read
pub fn put_on_record(
    life: Life,
    slug: &str,
    dir: &TreeDir,
    base: &Path,
    line: &str,
    owed: Owed,
    others: Option<Job>,
) -> String {
    let mut jobs = Vec::new();
    let written = match owed {
        Owed::Record => append(line),
        Owed::Settler => Written::No,
    };
    match written {
        Written::Yes => {}
        // no caller waits on a look at the whole ledger
        Written::YesAndDue => settle_unwaited(dir, base, &[Job::Ledger]),
        // a ledger that takes no line is a settler's to tell of too
        Written::No => {
            life.note(&["record", line]);
            life.note(&["settle", "1"]);
            jobs.push(Job::Invocation(slug.to_string()));
        }
    }
    jobs.extend(others);
    if jobs.is_empty() {
        life.forget();
        return String::new();
    }
    let settled = settle(dir, base, &jobs);
    if written != Written::No || settled != Settled::Not {
        life.forget();
    }
    match settled {
        Settled::Done(text) => text,
        Settled::Not => String::new(),
    }
}

/// `mech.gate reap <worktree>`: the same as each start does first, for an init, which starts no skill. it is over once all is paid
pub fn run(args: &[OsString]) -> i32 {
    let [tree] = args else {
        return CODE_UNABLE;
    };
    let found = path_of(sys::own_pid()).and_then(|here| {
        let base = base_of(&here)?;
        if Invoker::of(&here, &base).is_some() {
            leave_into_gates(&base).ok()?;
        }
        Some((TreeDir::of(Path::new(tree))?, base))
    });
    let Some((dir, base)) = found else {
        return CODE_UNABLE;
    };
    if let Some(payer) = reap(&dir, &base) {
        sys::exit_of(payer);
    }
    0
}

/// an invocation whose gate died is ended here and now, since it counts in a width till then. what is owed of it is paid by a
/// child, which may take seconds: its pid is for whoever has to wait till all is paid. a start waits on none of it
pub fn reap(dir: &TreeDir, base: &Path) -> Option<i32> {
    let mut owed = Vec::new();
    for dead in all_dead(dir) {
        let node = dead.node(base);
        if let Some(node) = &node {
            dead.end(node);
        }
        // its invoker heard of no gate, so whatever ran is that one's
        if dead.told.stage == Stage::Unbegun {
            clear(&dead, dir, node.as_ref());
            dead.life.forget();
            continue;
        }
        if dead.told.record.is_none() {
            dead.life
                .note(&["record", &line_of(&dead, dir, base, node.as_ref())]);
        }
        clear(&dead, dir, node.as_ref());
        owed.push(dead);
    }
    if owed.is_empty() {
        return None;
    }
    let mut kept = Vec::new();
    for dead in &owed {
        kept.push(dead.life.fd());
    }
    sys::fork_keeping(&kept, || {
        // it may outlive this gate, so it is in no terminal and in no node of whoever called
        sys::leave_terminal();
        let _ = leave_into_gates(base);
        let _ = let_go_of(&[0, 1, 2]);
        pay(owed, dir, base);
        0
    })
    .ok()
}

fn clear(dead: &Dead, dir: &TreeDir, node: Option<&Node>) {
    if dead.told.stage != Stage::Over {
        dead.life.note(&["over"]);
    }
    // what only one with a disk key has
    let _ = fs::remove_file(ask::path_of(dir, &dead.slug));
    if let Some(mech) = Mech::of(&dead.told.skill) {
        let _ = fs::remove_dir_all(temp_path_of(&own_path_of(&mech, dir), &dead.slug));
    }
    if let Some(node) = node {
        remove_nodes(node);
    }
}

/// what its node tells still, and how it ended, where its gate said so
fn line_of(dead: &Dead, dir: &TreeDir, base: &Path, node: Option<&Node>) -> String {
    let own = node.and_then(|node| Some(node.below("own")));
    let sums = node.and_then(|node| Sums::of(&node.0, base));
    let around = node.and_then(box_around);
    let report = own.as_ref().and_then(|own| {
        let seen = Seen {
            slug: &dead.slug,
            told: &dead.told,
            own,
            sums: sums.as_ref(),
            wall_us: None,
            before: None,
            disk: None,
            away: None,
            kept: around.as_ref(),
        };
        Some(seen.report())
    });
    Line {
        slug: &dead.slug,
        dir,
        told: &dead.told,
        ended_ns: None,
        exit: None,
        loss: Loss::None,
        waited_us: None,
        report,
        by: By::Peer,
    }
    .text()
}

fn pay(owed: Vec<Dead>, dir: &TreeDir, base: &Path) {
    let mut wanted = Vec::new();
    for dead in owed {
        wanted.extend(wanted_after(&dead.told, dir));
        // no settler could do it, however often it was tried. what is known goes on record all the same, and a stop tells of the rest
        if dead.told.settles >= limits::SETTLE_TRIES.count {
            if let Some(line) = &dead.life.told().record {
                append(line);
            }
            let _ = note_unsettled(&dead.told, dir);
            dead.life.forget();
            continue;
        }
        dead.life
            .note(&["settle", &(dead.told.settles + 1).to_string()]);
        if settle(dir, base, &[Job::Invocation(dead.slug.clone())]) != Settled::Not {
            dead.life.forget();
        }
    }
    wanted.sort_unstable();
    wanted.dedup();
    if !wanted.is_empty() {
        settle(dir, base, &[Job::Awake(wanted)]);
    }
}

/// a notice as `daoMechNotice` reads them, in ram: whoever invoked it is long gone, so the next stop is who can tell. one per skill,
/// so a program that never works leaves no pile of them
fn note_unsettled(told: &Told, dir: &TreeDir) -> std::io::Result<()> {
    let notices = dir.dir.join("notices");
    dir_at(&notices)?;
    let mut file = sys::file_unnamed_in(&notices)?;
    file.write_all(unsettled_notice(told, sys::wall_ns()).as_bytes())?;
    let name = format!("write-lost.{}", path_segment(&told.skill));
    taken_is_fine(sys::name_file(&file, &notices.join(name)))
}

fn unsettled_notice(told: &Told, now_ns: u64) -> String {
    let own = Mech::of(&told.skill).map_or_else(|| told.skill.clone(), |mech| mech.own);
    let name = own.strip_prefix("skill=").unwrap_or(&own);
    let went = match &told.verdict {
        Some((how, Some(cause))) => format!("{how} {cause}"),
        Some((how, None)) => how.clone(),
        None => "lost".to_string(),
    };
    let text = [
        format!("💥 MalfunctionError: an invocation of {name} was never settled\n"),
        format!("   ├─ skill = {}\n", told.skill),
        format!("   ├─ trigg = {}\n", told.trigg),
        format!("   ├─ went = {went}\n"),
        "   ├─ strike = none, though it may have earned one\n".to_string(),
        format!(
            "   ├─ cause = rhachet's own settler failed at it {} times\n",
            limits::SETTLE_TRIES.count
        ),
        "   └─ solve = install rhachet anew. where that says the same, report it at https://github.com/ehmpathy/rhachet/issues\n"
            .to_string(),
    ]
    .concat();
    let notice = json::object(&[
        ("kind", json::text("write-lost")),
        ("occurredAt", json::moment(now_ns)),
        ("skill", json::text(&told.skill)),
        ("text", json::text(&text)),
    ]);
    format!("{notice}\n")
}

/// a program that outlives its invoker keeps none of these open, or `$(rhx a)` would wait on it
pub fn let_go_of(streams: &[i32]) -> std::io::Result<()> {
    let naught = File::options().read(true).write(true).open("/dev/null")?;
    for at in streams {
        sys::put_at(&naught, *at);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// that typescript reads it is `gate.record.integration.test.ts`'s to show
    #[test]
    fn what_was_never_settled_is_told() {
        let told = Told::of_text(
            "invocation\ts\tskill://repo=a/role=b/skill=c\tcall\nverdict\tcancelled\ttime.wall\n",
        );
        let notice = unsettled_notice(&told, 0);
        assert!(notice.starts_with("{\"kind\":\"write-lost\",\"occurredAt\":\"1970-01-01T"));
        assert!(notice.contains("\"skill\":\"skill://repo=a/role=b/skill=c\""));
        assert!(notice.contains("an invocation of c was never settled\\n"));
        assert!(notice.contains("went = cancelled time.wall\\n"));
        assert!(notice.ends_with("\\n\"}\n"));
    }
}
