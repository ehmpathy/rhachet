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
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct AwayUse {
    pub cpu_us: u64,
    /// how long some process of it wanted a cpu and had none
    pub pressure_us: u64,
    /// none where the work of someone else is in one of them, since the kernel has one peak for all who ever were there
    pub most: Option<Most>,
}

/// the most of all that were there at once
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Most {
    pub ram: u64,
    pub cache: u64,
    pub tasks: u64,
}

const NAUGHT: AwayUse = AwayUse {
    cpu_us: 0,
    pressure_us: 0,
    most: Some(Most {
        ram: 0,
        cache: 0,
        tasks: 0,
    }),
};

/// since when is what a node counts ours?
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum OursSince {
    /// it was made after our own node was, and has our work alone
    ItsStart,
    /// it had work of ours before, and that is in our total already
    LastSeen(Counted),
    /// it was there before us, so what it says by now is someone else's
    Now,
}

/// what a node counts, from its start on. each only rises
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
struct Counted {
    cpu_us: u64,
    pressure_us: u64,
}

/// a node of the box's that has work of ours alone. its files are open from the first look on, since it is gone as soon as that
/// work is over
struct Away {
    node: Node,
    number: u64,
    events: Watch,
    cpu: Option<Watch>,
    ram: Option<Watch>,
    stat: Option<Watch>,
    tasks: Option<Watch>,
    pressure: Option<Watch>,
    /// what it counted that is none of ours, or is in our total already
    before: Counted,
    /// and by its last look
    now: Counted,
    /// none where its peak is not ours to tell
    most: Option<Most>,
}

impl Away {
    fn of(node: Node, number: u64, since: OursSince) -> Option<Away> {
        let mut one = Away {
            events: Watch::of(&node, "cgroup.events")?,
            cpu: Watch::of(&node, "cpu.stat"),
            ram: Watch::of(&node, "memory.peak"),
            stat: Watch::of(&node, "memory.stat"),
            tasks: Watch::of(&node, "pids.peak"),
            pressure: Watch::of(&node, "cpu.pressure"),
            before: Counted::default(),
            now: Counted::default(),
            most: (since != OursSince::Now).then(Most::default),
            number,
            node,
        };
        one.read();
        one.before = match since {
            OursSince::ItsStart => Counted::default(),
            OursSince::LastSeen(counted) => counted,
            OursSince::Now => one.now,
        };
        Some(one)
    }

    /// each figure, where it can be read still. one of a node that is gone stays as it was
    fn read(&mut self) {
        let of =
            |file: &Option<Watch>, name: &str| file.as_ref().and_then(|file| file.figure(name));
        let whole = |file: &Option<Watch>| file.as_ref().and_then(Watch::whole);
        if let Some(us) = of(&self.cpu, "usage_usec") {
            self.now.cpu_us = us;
        }
        if let Some(us) = self.pressure.as_ref().and_then(Watch::pressure_us) {
            self.now.pressure_us = us;
        }
        let Some(most) = &mut self.most else { return };
        if let Some(bytes) = whole(&self.ram) {
            most.ram = bytes;
        }
        if let Some(file) = of(&self.stat, "file") {
            most.cache = file.saturating_sub(of(&self.stat, "shmem").unwrap_or(0));
        }
        if let Some(count) = whole(&self.tasks) {
            most.tasks = count;
        }
    }

    /// what is ours of it
    fn add_to(&self, used: &mut AwayUse) {
        used.cpu_us += self.now.cpu_us - self.before.cpu_us;
        used.pressure_us += self.now.pressure_us - self.before.pressure_us;
    }

    /// false as well once the node itself is gone
    fn has_process(&self) -> bool {
        self.events.figure("populated").unwrap_or(0) > 0
    }
}

/// the kernel's own number of a node, which no other ever has, and a later one has a higher one. by `__kernfs_new_node` in linux
/// `fs/kernfs/dir.c`: the low 32 bits go round, and the high 32 rise by one each time that they do. none where it is gone
fn number_of(node: &Node) -> Option<u64> {
    Some(fs::metadata(&node.0).ok()?.ino())
}

pub struct Lookout {
    timer: Timer,
    every: Duration,
    then: Then,
    alive: Vec<Away>,
    /// each by its number, since another may have its path by now, and what it had counted by its end
    over: Vec<(u64, Counted)>,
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
            total: NAUGHT,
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
                self.add(at, number_of(own));
            }
        }
    }

    /// `own` is the number of our own node
    fn add(&mut self, at: &Node, own: Option<u64>) {
        let Some(number) = number_of(at) else { return };
        let last = self.over.iter().rfind(|(over, _)| *over == number);
        let since = match last {
            Some((_, counted)) => OursSince::LastSeen(*counted),
            None if own.is_some_and(|own| number > own) => OursSince::ItsStart,
            None => OursSince::Now,
        };
        self.alive.extend(Away::of(at.clone(), number, since));
    }

    /// the figures of each as they are now. one that is empty is over, and isn't looked at again
    pub fn read(&mut self) {
        let mut at_once = Some(Most::default());
        for one in &mut self.alive {
            one.read();
            at_once = at_once.zip(one.most).and_then(|(all, one)| {
                Some(Most {
                    ram: all.ram + one.ram,
                    cache: all.cache + one.cache,
                    tasks: all.tasks + one.tasks,
                })
            });
        }
        self.total.most = self.total.most.zip(at_once).and_then(|(most, now)| {
            let tasks = most.tasks.max(now.tasks);
            let ram = if now.ram > most.ram { now } else { most };
            Some(Most { tasks, ..ram })
        });
        for mut one in std::mem::take(&mut self.alive) {
            if one.has_process() {
                self.alive.push(one);
                continue;
            }
            // its last process may have ended since that read, and no one adds to it any more
            one.read();
            one.add_to(&mut self.total);
            self.over.push((one.number, one.now));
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
            one.add_to(&mut used);
        }
        (used != NAUGHT).then_some(used)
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
    use std::path::PathBuf;

    /// what a node of the box's says of itself
    struct Says {
        populated: u64,
        cpu_us: u64,
        pressure_us: u64,
        most: u64,
    }

    fn node_that(says: &Says, path: PathBuf) -> Node {
        fs::create_dir_all(&path).expect("a dir");
        let Says {
            populated,
            cpu_us,
            pressure_us,
            most,
        } = says;
        for (file, text) in [
            ("cgroup.events", format!("populated {populated}\n")),
            ("cpu.stat", format!("usage_usec {cpu_us}\n")),
            (
                "cpu.pressure",
                format!("some avg10=0.00 total={pressure_us}\n"),
            ),
            ("memory.peak", format!("{most}\n")),
            ("memory.stat", format!("file {most}\nshmem 0\n")),
            ("pids.peak", format!("{most}\n")),
        ] {
            fs::write(path.join(file), text).expect("a file");
        }
        Node(path)
    }

    fn dir_of(name: &str) -> PathBuf {
        std::env::temp_dir().join(format!("gate-away-{name}-{}", sys::own_pid()))
    }

    const FIRST: Says = Says {
        populated: 1,
        cpu_us: 1_000,
        pressure_us: 500,
        most: 7,
    };

    #[test]
    fn what_a_node_counted_before_us_is_not_ours() {
        let dir = dir_of("before");
        let node = node_that(&FIRST, dir.clone());
        let mut lookout = Lookout::new(Then::Count).expect("a lookout");
        // no later than our own
        lookout.add(&node, number_of(&node));
        node_that(
            &Says {
                cpu_us: 1_300,
                pressure_us: 620,
                ..FIRST
            },
            dir.clone(),
        );
        let used = lookout.used();
        fs::remove_dir_all(&dir).expect("gone");
        assert_eq!(
            used,
            Some(AwayUse {
                cpu_us: 300,
                pressure_us: 120,
                most: None,
            })
        );
    }

    #[test]
    fn all_that_one_made_after_ours_counts_is_ours_and_once() {
        let dir = dir_of("after");
        let node = node_that(&FIRST, dir.clone());
        let mut lookout = Lookout::new(Then::Count).expect("a lookout");
        lookout.add(&node, Some(0));
        let most = Some(Most {
            ram: 7,
            cache: 7,
            tasks: 7,
        });
        let first = AwayUse {
            cpu_us: 1_000,
            pressure_us: 500,
            most,
        };
        assert_eq!(lookout.used(), Some(first));

        // it is over, and then more of our work is moved there, which is at work by the time that we look
        node_that(
            &Says {
                populated: 0,
                ..FIRST
            },
            dir.clone(),
        );
        assert_eq!(lookout.used(), Some(first));
        node_that(
            &Says {
                cpu_us: 1_400,
                pressure_us: 600,
                ..FIRST
            },
            dir.clone(),
        );
        lookout.add(&node, Some(0));
        let used = lookout.used();
        fs::remove_dir_all(&dir).expect("gone");
        assert_eq!(
            used,
            Some(AwayUse {
                cpu_us: 1_400,
                pressure_us: 600,
                most,
            })
        );
    }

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
