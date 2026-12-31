//! .what = the caps of a role and of a repo, in the kernel as the flat file has them: compared at each start, written where they differ
//! .why  = a node may be older than its cap. someone wrote one in a storm, and forty invocations are alive in it: the next start
//!   binds them all
#![forbid(unsafe_code)]

use std::time::Duration;

use crate::budgets::{Key, Limits};
use crate::cgroup::{cpu_max_of, Node};
use crate::sys;
use crate::watch::SumCaps;

/// the kernel keeps ram by whole pages
const PAGE: u64 = 4096;
/// how long till the new figure is there to read, which is long before the kernel is done with it
const READ_BACK_WAIT: Duration = Duration::from_millis(100);

/// children at work on what this invocation need not wait for: a cap that takes long to write, a dead peer's end on record. each
/// is waited for as this goes, once all is said
#[derive(Default)]
pub struct Children(Vec<i32>);

impl Children {
    pub fn wait_at_the_end(&mut self, pid: i32) {
        self.0.push(pid);
    }
}

impl Drop for Children {
    fn drop(&mut self) {
        for pid in self.0.drain(..) {
            sys::exit_of(pid);
        }
    }
}

/// bind both sums anew. each key that the kernel wouldn't take comes back, since it binds no one
pub fn keep_caps(sums: &SumCaps, children: &mut Children) -> Vec<Key> {
    let mut unkept = Vec::new();
    for (node, limits) in [(&sums.at.tree, &sums.repo), (&sums.at.role, &sums.role)] {
        // systemd writes what a slice has, and would put back whatever we wrote there by hand
        if node.is_slice() {
            continue;
        }
        if !keep_cpu(node, limits) {
            unkept.push(Key::CpuRate);
        }
        if !keep_ram(node, limits, children) {
            unkept.push(Key::Ram);
        }
    }
    unkept
}

/// it is written only where it differs, since a write starts its span over
fn keep_cpu(node: &Node, limits: &Limits) -> bool {
    let wanted = limits
        .count(Key::CpuRate)
        .map_or_else(|| "max 100000".to_string(), cpu_max_of);
    let now = node.text("cpu.max").unwrap_or_default();
    let is_same =
        now.trim() == wanted || (limits.get(Key::CpuRate).is_none() && now.starts_with("max "));
    is_same || node.put("cpu.max", &wanted).is_ok()
}

fn keep_ram(node: &Node, limits: &Limits, children: &mut Children) -> bool {
    let wanted = limits
        .count(Key::Ram)
        .and_then(|bytes| Some(bytes / PAGE * PAGE));
    let (now, used) = (
        node.figure("memory.max"),
        node.figure("memory.current").unwrap_or(0),
    );
    let is_past = wanted.is_some_and(|wanted| used > wanted);
    if now == wanted && !is_past {
        return true;
    }
    // with swap left on, the kernel would move them past the cap to disk rather than end one
    let swap = if wanted.is_some() { "0" } else { "max" };
    if node.put("memory.swap.max", swap).is_err() && wanted.is_some() {
        return false;
    }
    let text = wanted.map_or_else(|| "max".to_string(), |bytes| bytes.to_string());
    if !is_past {
        return node.put("memory.max", &text).is_ok();
    }

    // the kernel makes room inside this write, and a gate in there would read no clock. so a child is in it, and this one goes
    // on as soon as the new figure binds
    let written = sys::fork_keeping(&[], || i32::from(node.put("memory.max", &text).is_err()));
    let Ok(pid) = written else { return false };
    children.wait_at_the_end(pid);
    let until = sys::awake_ns() + READ_BACK_WAIT.as_nanos() as u64;
    while node.figure("memory.max") != wanted {
        if sys::awake_ns() > until {
            return false;
        }
        sys::wait_any(&[], Some(Duration::from_millis(1)));
    }
    true
}
