//! .what = the box of a keeper, as a gate looks at it: what broke in it since its line was written, and whether it is shut
//! .why  = no one of ours is beside a box as its processes go on. so each gate that starts looks, and one that is at work in a box
//!   watches it. neither changes aught there: a settler does, with that box's lock
#![forbid(unsafe_code)]

use std::fs;
use std::os::fd::{AsRawFd, RawFd};
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};

use crate::budgets::{BoxOfMech, Budgets};
use crate::cgroup::{Node, Watch};
use crate::invoker::file_of;
use crate::life::{is_over, is_slug, remove_nodes};
use crate::settle::Job;
use crate::text::{path_segment, tsv_field, Mech};

const LINES: &str = ".agent/.cache/repo=rhachet/skill=mech/boxes";
const FORM: &str = "1";
/// how many fields there are in this form; a newer rhachet may have more at the end
const FIELDS: usize = 13;

/// does an invocation of it leave aught up, on purpose?
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Keeps {
    #[default]
    Naught,
    Up,
}

/// what was read of a box last: `daoMechKeeperBox`
#[derive(Clone, Debug, PartialEq, Eq)]
struct BoxLine {
    boot: String,
    node: u64,
    trigg: String,
    /// how many processes the kernel had ended in it
    killed: u64,
    /// when the last breach in it was, as text: all that is asked of it is whether it is another one by now
    breach_at: String,
}

impl BoxLine {
    fn of_text(text: &str) -> Option<BoxLine> {
        let fields: Vec<String> = text
            .lines()
            .next()?
            .split('\t')
            .flat_map(|field| [tsv_field(field)])
            .collect();
        if fields.len() < FIELDS || fields[0] != FORM {
            return None;
        }
        let count = |at: usize| fields[at].parse::<u64>().ok();
        for at in 9..FIELDS {
            count(at)?;
        }
        Some(BoxLine {
            boot: fields[1].clone(),
            node: count(2)?,
            trigg: fields[4].clone(),
            killed: count(7)?,
            breach_at: fields[8].clone(),
        })
    }

    fn of(tree: &Path, mech: &Mech) -> Option<BoxLine> {
        BoxLine::of_text(&fs::read_to_string(path_of(tree, mech)).ok()?)
    }
}

fn path_of(tree: &Path, mech: &Mech) -> PathBuf {
    let own = mech.own.strip_prefix("skill=").unwrap_or(&mech.own);
    let name = format!("{}.{}.{own}", mech.repo, mech.role);
    tree.join(LINES).join(path_segment(&name))
}

/// a slice that no one can fill: systemd starts no unit that it finds a link to naught for
fn is_masked(slice: &str) -> bool {
    std::env::var_os("HOME").is_some_and(|home| {
        let unit = Path::new(&home).join(".config/systemd/user").join(slice);
        fs::read_link(unit).is_ok_and(|to| to == Path::new("/dev/null"))
    })
}

/// the kernel's own number of a node; none where it is gone
fn number_of(node: &Node) -> Option<u64> {
    Some(fs::metadata(&node.0).ok()?.ino())
}

fn is_full_of_tasks(node: &Node) -> bool {
    node.figure("pids.peak")
        .zip(node.figure("pids.max"))
        .is_some_and(|(peak, most)| peak >= most)
}

/// the box that an invocation's node is right in; none for any other's
pub fn box_around(node: &Node) -> Option<Node> {
    let around = Node(node.0.parent()?.to_path_buf());
    around.is_slice().then_some(around)
}

/// where what is called from inside a box goes: beside it, since it is no part of what the keeper keeps up
pub fn calls_beside(node: &Node) -> Option<Node> {
    Some(calls_of(&box_around(node)?))
}

fn calls_of(node: &Node) -> Node {
    let mut name = node.0.clone().into_os_string();
    name.push(".calls");
    Node(PathBuf::from(name))
}

/// the box that an invocation is at work in
pub struct Kept {
    pub node: Node,
    slice: String,
    tree: PathBuf,
    mech: Mech,
    /// its counts, open for as long as this is at work: a figure is read where it is waited for. the kernel says that a file has
    /// changed till that same one is read, so a read by its path would leave it due for good, and the gate would spin
    ram: Option<Watch>,
    tasks: Option<Watch>,
    /// how often it had met its limit of ram as this began
    met: u64,
    /// and how many forks it had refused, where the kernel counts those at the box
    refused: u64,
    number: Option<u64>,
    breach_at: Option<String>,
}

impl Kept {
    pub fn of(node: Node, slice: &str, tree: &Path, mech: &Mech) -> Kept {
        // the box's own count alone: a child that met a limit of its own is no breach of the box
        let ram = Watch::of(&node, "memory.events.local");
        let tasks = Watch::of(&node, "pids.events");
        Kept {
            met: met_in(ram.as_ref()),
            refused: refused_in(tasks.as_ref()),
            ram,
            tasks,
            number: number_of(&node),
            breach_at: BoxLine::of(tree, mech).and_then(|line| Some(line.breach_at)),
            node,
            slice: slice.to_string(),
            tree: tree.to_path_buf(),
            mech: mech.clone(),
        }
    }

    /// what the kernel says has changed: its ram, and its tasks
    pub fn fds(&self) -> [RawFd; 2] {
        [fd_of(self.ram.as_ref()), fd_of(self.tasks.as_ref())]
    }

    /// has it met its limit of ram since? some process of it was ended then, whoever's that is
    pub fn is_past_ram(&self) -> bool {
        met_in(self.ram.as_ref()) > self.met
    }

    /// was a fork refused by its limit of tasks since? `of_own` is how many were counted at the invocation's own node
    pub fn is_past_depth(&self, of_own: u64) -> bool {
        // read each time, whatever `of_own` is, or it would stay due
        let of_box = refused_in(self.tasks.as_ref());
        (of_own > 0 || of_box > self.refused) && is_full_of_tasks(&self.node)
    }

    /// all in it was ended, by someone's order
    pub fn is_shut(&self) -> bool {
        is_masked(&self.slice) || number_of(&self.node) != self.number
    }

    /// was a breach read in it since? a peer may have read it first, and had the box ended for it
    pub fn has_broken(&self) -> bool {
        let now = BoxLine::of(&self.tree, &self.mech).and_then(|line| Some(line.breach_at));
        now != self.breach_at
    }

    /// what this invocation called, all of it beside the box
    pub fn calls(&self, slug: &str) -> Node {
        calls_of(&self.node).below(slug)
    }

    pub fn job(&self) -> Job {
        Job::Kills(self.mech.address.clone())
    }

    /// each node in it that has no process, of an invocation that is over. one that has some is what a keeper keeps
    pub fn sweep(&self) {
        for place in [self.node.clone(), calls_of(&self.node)] {
            for entry in fs::read_dir(&place.0).into_iter().flatten().flatten() {
                let name = entry.file_name();
                let Some(slug) = name.to_str().filter(|name| is_slug(name)) else {
                    continue;
                };
                let node = place.below(slug);
                if !node.has_process() && file_of(slug).is_none_or(|path| is_over(&path)) {
                    remove_nodes(&node);
                    node.remove();
                }
            }
        }
    }
}

pub fn met_by(node: &Node) -> u64 {
    node.figure_of("memory.events.local", "oom").unwrap_or(0)
}

fn met_in(ram: Option<&Watch>) -> u64 {
    ram.and_then(|ram| ram.figure("oom")).unwrap_or(0)
}

/// of a node's `pids.events`. up to linux 6.10 a refused fork is counted at the node that forked; since 6.11, at the node whose limit
/// refused it, and above that
pub fn refused_in(tasks: Option<&Watch>) -> u64 {
    tasks.and_then(|tasks| tasks.figure("max")).unwrap_or(0)
}

/// one that isn't there is never due
pub fn fd_of(watch: Option<&Watch>) -> RawFd {
    watch.map_or(-1, AsRawFd::as_raw_fd)
}

/// a job for each keeper here in whose box aught broke that no one has read, or that is shut and full still. the one that is about
/// to start is left out: its relay does that first
pub fn all_owed(budgets: &Budgets, tree: &Path, base: &Path, but: &Mech) -> Vec<Job> {
    let mut jobs = Vec::new();
    for (address, one) in budgets.boxes() {
        let Some(mech) = Mech::of(address).filter(|mech| mech.address != but.address) else {
            continue;
        };
        if let Some(node) = node_of(budgets, base, &mech, &one).filter(Node::is_there) {
            if is_owed(&node, &one, tree, &mech) {
                jobs.push(Job::Kills(mech.address));
            }
        }
    }
    jobs
}

fn is_owed(node: &Node, one: &BoxOfMech, tree: &Path, mech: &Mech) -> bool {
    if is_masked(&one.slice) && node.has_process() {
        return true;
    }
    // with no line, no one of ours ever filled it
    let Some(line) = BoxLine::of(tree, mech) else {
        return false;
    };
    let boot = fs::read_to_string("/proc/sys/kernel/random/boot_id").unwrap_or_default();
    let is_same = line.boot == boot.trim() && Some(line.node) == number_of(node);
    let known = if is_same { line.killed } else { 0 };
    let killed = node.figure_of("memory.events", "oom_kill").unwrap_or(0);
    killed > known || is_full_of_tasks(node)
}

pub fn node_of(budgets: &Budgets, base: &Path, mech: &Mech, one: &BoxOfMech) -> Option<Node> {
    let role = budgets.node_of(&mech.role_address())?;
    Some(Node(base.join(role).join(&one.slice)))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// `daoMechKeeperBox.integration.test.ts` reads this same list
    #[test]
    fn a_line_as_typescript_has_it() {
        let cases = include_str!("../../../../../../.test/assets/mech/keeperBoxLines.tsv");
        for case in cases.lines().filter(|line| !line.starts_with("# ")) {
            let fields: Vec<&str> = case.split('\t').collect();
            let [name, line, wanted] = fields[..] else {
                panic!("three fields: {case}");
            };
            let line = line
                .replace("<tab>", "\t")
                .replace("<time>", &format!("2026-01-01T{}Z", ["00"; 3].join(":")));
            let ours = BoxLine::of_text(&line).map_or_else(
                || "none".to_string(),
                |one| format!("{} {} {} {}", one.boot, one.node, one.trigg, one.killed),
            );
            assert_eq!(ours, wanted, "of {name}");
        }
    }

    #[test]
    fn what_a_box_calls_is_beside_it() {
        let role = Path::new("/cg/rhachet.slice/rhachet-a.slice/rhachet-a-b.slice");
        let slice = role.join("rhachet-a-b-c.slice");
        assert_eq!(
            calls_beside(&Node(slice.join("0a1b2c3d-1-2"))),
            Some(Node(role.join("rhachet-a-b-c.slice.calls")))
        );
        assert_eq!(calls_beside(&Node(role.join("skill=c/0a1b2c3d-1-2"))), None);
    }

    #[test]
    fn a_line_is_by_the_skill_alone() {
        let mech = Mech::of("skill://repo=.this/role=any/skill=use.testdb").expect("a skill");
        assert_eq!(
            path_of(Path::new("/t"), &mech),
            Path::new("/t").join(LINES).join(".this.any.use.testdb")
        );
    }
}
