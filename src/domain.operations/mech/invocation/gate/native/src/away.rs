//! .what = what an invocation started, and a tool of the box moved out of its node: found, and taken back or counted
//! .why  = a box may have a place of its own for some work. one has each jest run ask systemd for a scope, so the run left the
//!   skill that began it, with all it used. whatever a skill starts is that skill's cost, wherever the box has it run
//! .note = the kernel tells no one that a process left a node that others are in still. so this looks, soon at first and then
//!   seldom. one that is short is never looked at
#![forbid(unsafe_code)]

use std::fs;
use std::os::fd::{AsRawFd, RawFd};
use std::os::unix::fs::MetadataExt;
use std::path::Path;
use std::time::Duration;

use crate::cgroup::{path_of, Node, Watch};
use crate::limits;
use crate::procs::Proc;
use crate::sys::Timer;

/// one that is moved as it forks is there in the next pass. past this many, the next look has the rest
const PASSES: usize = 4;
/// the first name of each node that is rhachet's own: a gate, a clone, or another skill, each with its own cost
const OURS: &str = "rhachet";

/// what is done with one that was moved
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Then {
    /// a budget reaches it, and binds only what is in its node
    TakeBack,
    /// none does, so it stays where the box wants it, and is counted there
    Count,
}

/// what was used outside of its own node
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct AwayUse {
    pub cpu_us: u64,
    /// the most of all that were there at once
    pub ram: u64,
    pub cache: u64,
    pub tasks: u64,
    /// how long some process of it wanted a cpu and had none
    pub pressure_us: u64,
}

/// a node of the box's that has work of ours alone. its files are open from the first look on, since it is gone as soon as that
/// work is over
struct Away {
    node: Node,
    events: Watch,
    cpu: Option<Watch>,
    ram: Option<Watch>,
    stat: Option<Watch>,
    tasks: Option<Watch>,
    pressure: Option<Watch>,
    /// what it had used before we were there
    cpu_before_us: u64,
    seen: AwayUse,
}

impl Away {
    /// one made since ours was made for this work, so all it ever used is ours
    fn of(node: Node, is_new: bool) -> Option<Away> {
        let cpu = Watch::of(&node, "cpu.stat");
        let used_us = cpu.as_ref().and_then(|cpu| cpu.figure("usage_usec"));
        let cpu_before_us = if is_new { 0 } else { used_us.unwrap_or(0) };
        Some(Away {
            events: Watch::of(&node, "cgroup.events")?,
            ram: Watch::of(&node, "memory.peak"),
            stat: Watch::of(&node, "memory.stat"),
            tasks: Watch::of(&node, "pids.peak"),
            pressure: Watch::of(&node, "cpu.pressure"),
            cpu,
            cpu_before_us,
            seen: AwayUse::default(),
            node,
        })
    }

    /// each figure, where it can be read still. one of a node that is gone stays as it was
    fn read(&mut self) {
        let of =
            |file: &Option<Watch>, name: &str| file.as_ref().and_then(|file| file.figure(name));
        let whole = |file: &Option<Watch>| file.as_ref().and_then(Watch::whole);
        let seen = &mut self.seen;
        if let Some(us) = of(&self.cpu, "usage_usec") {
            seen.cpu_us = us.saturating_sub(self.cpu_before_us);
        }
        if let Some(bytes) = whole(&self.ram) {
            seen.ram = bytes;
        }
        if let Some(file) = of(&self.stat, "file") {
            seen.cache = file.saturating_sub(of(&self.stat, "shmem").unwrap_or(0));
        }
        if let Some(count) = whole(&self.tasks) {
            seen.tasks = count;
        }
        if let Some(us) = self.pressure.as_ref().and_then(Watch::pressure_us) {
            seen.pressure_us = us;
        }
    }

    /// false as well once the node itself is gone
    fn has_process(&self) -> bool {
        self.events.figure("populated").unwrap_or(0) > 0
    }
}

/// the kernel's own number of a node: a later one has a higher one
fn number_of(node: &Node) -> u64 {
    fs::metadata(&node.0).map_or(0, |stat| stat.ino())
}

pub struct Lookout {
    timer: Timer,
    every: Duration,
    then: Then,
    alive: Vec<Away>,
    over: Vec<Node>,
    /// of those that are over, and the most there ever was at once
    total: AwayUse,
}

impl Lookout {
    pub fn new(then: Then) -> std::io::Result<Lookout> {
        let lookout = Lookout {
            timer: Timer::new()?,
            every: limits::AWAY_LOOK_FIRST.span(),
            then,
            alive: Vec::new(),
            over: Vec::new(),
            total: AwayUse::default(),
        };
        lookout.timer.set(lookout.every);
        Ok(lookout)
    }

    pub fn timer_fd(&self) -> RawFd {
        self.timer.as_raw_fd()
    }

    /// each changes as its node is empty, or no longer is
    pub fn fds(&self) -> Vec<RawFd> {
        self.alive
            .iter()
            .flat_map(|one| [one.events.as_raw_fd()])
            .collect()
    }

    /// look, and look again later: twice as long each time, up to the longest
    pub fn turn(&mut self, node: &Node, own: &Node, first: i32) -> Stuck {
        let stuck = self.look(node, own, first);
        self.every = (self.every * 2).min(limits::AWAY_LOOK_MOST.span());
        self.timer.set(self.every);
        stuck
    }

    /// whatever left since the last look, dealt with
    pub fn look(&mut self, node: &Node, own: &Node, first: i32) -> Stuck {
        let mut stuck = Stuck::None;
        for _ in 0..PASSES {
            let family = Family::of(first, node);
            if family.moved.is_empty() {
                break;
            }
            // what it used out there till now stays in that node's figures, whoever is taken back
            self.count(&family, own);
            if self.then == Then::Count {
                break;
            }
            let mut is_any_back = false;
            for (pid, _) in &family.moved {
                is_any_back |= own.adopt(*pid).is_ok();
            }
            if !is_any_back {
                stuck = Stuck::Some;
                break;
            }
        }
        self.read();
        stuck
    }

    fn count(&mut self, family: &Family, own: &Node) {
        for (_, at) in &family.moved {
            if self.alive.iter().any(|one| one.node == *at) {
                continue;
            }
            // a node that has others' work too would tell of that as ours
            let is_ours_alone = at.pids().iter().all(|pid| family.all.contains(pid));
            if is_ours_alone {
                // one that was over, and is in use again, had its first part counted already
                let is_new = number_of(at) > number_of(own) && !self.over.contains(at);
                self.alive.extend(Away::of(at.clone(), is_new));
            }
        }
    }

    /// the figures of each as they are now. one that is empty is over, and isn't looked at again
    pub fn read(&mut self) {
        let before = self.total;
        let mut at_once = AwayUse::default();
        for one in &mut self.alive {
            one.read();
            at_once.ram += one.seen.ram;
            at_once.cache += one.seen.cache;
            at_once.tasks += one.seen.tasks;
        }
        if at_once.ram > before.ram {
            (self.total.ram, self.total.cache) = (at_once.ram, at_once.cache);
        }
        self.total.tasks = before.tasks.max(at_once.tasks);
        for mut one in std::mem::take(&mut self.alive) {
            if one.has_process() {
                self.alive.push(one);
                continue;
            }
            // its last process may have ended since that read, and no one adds to it any more
            one.read();
            self.total.cpu_us += one.seen.cpu_us;
            self.total.pressure_us += one.seen.pressure_us;
            self.over.push(one.node);
        }
    }

    /// each process of ours that is out there still
    pub fn procs(&self) -> Vec<Proc> {
        self.alive
            .iter()
            .flat_map(|one| Proc::all_in(&one.node))
            .collect()
    }

    /// each node out there is ours alone, so all of it goes
    pub fn kill(&self) {
        for one in &self.alive {
            one.node.kill();
        }
    }

    /// all of it. none where naught was ever moved
    pub fn used(&mut self) -> Option<AwayUse> {
        self.read();
        let mut used = self.total;
        for one in &self.alive {
            used.cpu_us += one.seen.cpu_us;
            used.pressure_us += one.seen.pressure_us;
        }
        (used != AwayUse::default()).then_some(used)
    }
}

/// is one of them out of our reach, where a budget should bind it?
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Stuck {
    None,
    Some,
}

/// a process, with all that it and its own started
struct Family {
    all: Vec<i32>,
    /// each that is in a node of the box's, and which one
    moved: Vec<(i32, Node)>,
}

impl Family {
    fn of(first: i32, node: &Node) -> Family {
        let mut family = Family {
            all: Vec::new(),
            moved: Vec::new(),
        };
        let mut next = vec![first];
        while let Some(pid) = next.pop() {
            // it ended as we looked
            let Some(at) = path_of(pid) else {
                continue;
            };
            let is_in = at.starts_with(&node.0);
            // a gate, a clone, and what a gate watches are each on their own account
            if !is_in && is_ours(&at) {
                continue;
            }
            family.all.push(pid);
            if !is_in {
                family.moved.push((pid, Node(at)));
            }
            next.extend(children_of(pid));
        }
        family
    }
}

fn is_ours(path: &Path) -> bool {
    path.iter()
        .filter_map(|part| part.to_str())
        .any(|part| part == OURS || part.starts_with("rhachet."))
}

/// each thread has children of its own, as the kernel tells it
fn children_of(pid: i32) -> Vec<i32> {
    let mut all = Vec::new();
    for task in fs::read_dir(format!("/proc/{pid}/task"))
        .into_iter()
        .flatten()
        .flatten()
    {
        let children = fs::read_to_string(task.path().join("children")).unwrap_or_default();
        for word in children.split_whitespace() {
            all.extend(word.parse::<i32>());
        }
    }
    all
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::sys;

    #[test]
    fn a_node_of_rhachets_own() {
        let base = "/sys/fs/cgroup/user.slice/user@1000.service";
        for ours in [
            "rhachet.gates",
            "rhachet.clones",
            "rhachet/0a1b2c3d/a.b",
            "rhachet.slice/rhachet-0a1b2c3d.slice",
        ] {
            assert!(is_ours(&Path::new(base).join(ours)), "{ours}");
        }
        for box_of in ["test.slice/slot.scope", "app.slice/rhachetish.scope"] {
            assert!(!is_ours(&Path::new(base).join(box_of)), "{box_of}");
        }
    }

    #[test]
    fn a_child_is_found_by_its_parent() {
        let mut child = std::process::Command::new("sleep")
            .arg("5")
            .spawn()
            .expect("a child");
        let pid = child.id() as i32;
        assert!(children_of(sys::own_pid()).contains(&pid));
        child.kill().expect("ended");
        child.wait().expect("over");
    }

    #[test]
    fn one_at_home_is_moved_nowhere() {
        let here = path_of(sys::own_pid()).expect("a node");
        let family = Family::of(sys::own_pid(), &Node(here));
        assert!(family.all.contains(&sys::own_pid()));
        assert!(family.moved.is_empty());
    }
}
