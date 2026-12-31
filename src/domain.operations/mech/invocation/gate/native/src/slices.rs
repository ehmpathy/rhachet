//! .what = where a role has a keeper, the nodes of the sums are systemd's: each looked at before a start, and asked for where it
//!   is not as it is to be
//! .why  = systemd would put its own figures back whatever a gate wrote there. and one that it won't make is no reason to run
//!   naught: the invocation then goes in plain nodes, and what binds no one there is said
#![forbid(unsafe_code)]

use std::fs::{self, File};
use std::path::{Path, PathBuf};

use crate::budgets::{Key, Limits};
use crate::cgroup::Node;
use crate::invoker::Sums;
use crate::limits;
use crate::place::{dir_at, TreeDir};
use crate::text::Mech;
use crate::watch::SumCaps;

/// the kernel keeps ram by whole pages
const PAGE: u64 = 4096;
/// how far a rate may be off, in millionths of a core: systemd reads two decimals of a percent
const RATE_SLACK: u64 = 100;

/// each key that the kernel has otherwise than it is to be: `getAllMechSliceKeysUnkept`. a cap that was lifted, and binds yet, too
fn unkept_in(node: &Node, wanted: &Limits) -> Vec<Key> {
    let is_free = |file: &str| {
        node.text(file)
            .is_none_or(|text| text.trim() == "max" || text.starts_with("max "))
    };
    let mut unkept = Vec::new();
    let is_ram_kept = match wanted.count(Key::Ram) {
        Some(bytes) => {
            node.figure("memory.max") == Some(bytes / PAGE * PAGE)
                && node.figure("memory.swap.max") == Some(0)
        }
        None => is_free("memory.max"),
    };
    if !is_ram_kept {
        unkept.push(Key::Ram);
    }
    let is_rate_kept = match wanted.count(Key::CpuRate) {
        Some(rate) => node
            .text("cpu.max")
            .and_then(|text| rate_in(&text))
            .is_some_and(|now| now.abs_diff(rate * 1000) <= RATE_SLACK),
        None => is_free("cpu.max"),
    };
    if !is_rate_kept {
        unkept.push(Key::CpuRate);
    }
    unkept
}

/// a quota and its period → millionths of a core
fn rate_in(text: &str) -> Option<u64> {
    let (quota, period) = text.trim().split_once(' ')?;
    let (quota, period): (u64, u64) = (quota.parse().ok()?, period.parse().ok()?);
    (quota * 1_000_000).checked_div(period)
}

/// one node of a sum that systemd keeps, and is not as it is to be
struct Off {
    name: String,
    keys: Vec<Key>,
    now: Now,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Now {
    There,
    Gone,
}

fn all_off(sums: &SumCaps) -> Vec<Off> {
    let mut all = Vec::new();
    for (node, wanted) in [(&sums.at.tree, &sums.repo), (&sums.at.role, &sums.role)] {
        let Some(name) = node.0.file_name().filter(|_| node.is_slice()) else {
            continue;
        };
        let now = if node.is_there() {
            Now::There
        } else {
            Now::Gone
        };
        let keys = match now {
            Now::There => unkept_in(node, wanted),
            Now::Gone => [Key::Ram, Key::CpuRate]
                .into_iter()
                .filter(|key| wanted.get(*key).is_some())
                .collect(),
        };
        if now == Now::Gone || !keys.is_empty() {
            all.push(Off {
                name: name.to_string_lossy().into_owned(),
                keys,
                now,
            });
        }
    }
    all
}

/// the names to ask systemd for: each that is off, but for one that it would not do a moment ago
pub fn all_wanted(sums: &SumCaps, dir: &TreeDir) -> Vec<String> {
    all_off(sums)
        .into_iter()
        .flat_map(|off| [off.name])
        .filter(|name| !is_stuck(dir, name))
        .collect()
}

/// systemd was asked, by whoever it was: how is it now? each key that is off still comes back, and none where all is as it is to be
pub fn look_again(sums: &SumCaps, asked: &[String], dir: &TreeDir) -> Look {
    let off = all_off(sums);
    for name in asked {
        match off.iter().any(|off| off.name == *name) {
            true => note_stuck(dir, name),
            false => note_well(dir, name),
        }
    }
    let nodes = match off.iter().any(|off| off.now == Now::Gone) {
        true => Nodes::Gone,
        false => Nodes::There,
    };
    let unkept = off.into_iter().flat_map(|off| off.keys).collect();
    Look { nodes, unkept }
}

pub struct Look {
    pub nodes: Nodes,
    pub unkept: Vec<Key>,
}

/// can an invocation go below them?
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Nodes {
    There,
    Gone,
}

/// the sums of that worktree and of that skill's role, as they would be had no role here a keeper
pub fn plain_sums(at: &Sums, mech: &Mech, base: &Path) -> Sums {
    let tree = Node(base.join("rhachet").join(&at.tree8));
    Sums {
        tree8: at.tree8.clone(),
        role: tree.below(format!("{}.{}", mech.repo, mech.role)),
        tree,
    }
}

fn stuck_at(dir: &TreeDir, slice: &str) -> PathBuf {
    dir.dir.join("slices").join(format!("{slice}.stuck"))
}

/// a systemd that hangs would cost each start its whole wait. so for a while no one asks it for that one again
pub fn is_stuck(dir: &TreeDir, slice: &str) -> bool {
    fs::metadata(stuck_at(dir, slice))
        .and_then(|stat| stat.modified())
        .ok()
        .and_then(|at| at.elapsed().ok())
        .is_some_and(|age| age < limits::SLICE_RETRY_EVERY.span())
}

pub fn note_stuck(dir: &TreeDir, slice: &str) {
    if dir_at(&dir.dir.join("slices")).is_ok() {
        let _ = File::create(stuck_at(dir, slice));
    }
}

pub fn note_well(dir: &TreeDir, slice: &str) {
    let _ = fs::remove_file(stuck_at(dir, slice));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_rate_as_systemd_writes_it() {
        assert_eq!(rate_in("50000 100000\n"), Some(500_000));
        assert_eq!(rate_in("1230 100000"), Some(12_300));
        assert_eq!(rate_in("max 100000"), None);
        assert_eq!(rate_in("1 0"), None);
    }

    #[test]
    fn the_same_sums_with_no_slice() {
        let base = Path::new("/cg/user@1000.service");
        let mech = Mech::of("skill://repo=a/role=b/skill=c").expect("a skill");
        let at = Sums::of(
            &base.join("rhachet.slice/rhachet-0a1b2c3d.slice/rhachet-0a1b2c3d-9f8e7d6c.slice"),
            base,
        )
        .expect("sums");
        let plain = plain_sums(&at, &mech, base);
        assert_eq!(plain.role.0, base.join("rhachet/0a1b2c3d/a.b"));
        assert_eq!(plain.tree.0, base.join("rhachet/0a1b2c3d"));
    }
}
