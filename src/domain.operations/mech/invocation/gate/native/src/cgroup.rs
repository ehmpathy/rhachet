//! .what = a node of the kernel's own tree: made, limited, watched, read, ended whole, and taken away
//! .why  = the kernel bounds and counts a node with all that is ever started in it, so no process of an invocation can slip out
#![forbid(unsafe_code)]

use std::fs::{self, File, OpenOptions};
use std::io::{self, Read, Seek, Write};
use std::os::fd::{AsRawFd, RawFd};
use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::budgets::{Key, Limits};
use crate::sys;

const MOUNT: &str = "/sys/fs/cgroup";
const CONTROLLERS: [&str; 3] = ["cpu", "memory", "pids"];
const TRIES: usize = 4;

/// where a process is in that tree; none where it is gone, or the kernel has no such tree
pub fn path_of(pid: i32) -> Option<PathBuf> {
    let text = fs::read_to_string(format!("/proc/{pid}/cgroup")).ok()?;
    let path = text.lines().find_map(|line| line.strip_prefix("0::"))?;
    // the kernel says so of a node that was taken away under it
    if path.ends_with(" (deleted)") {
        return None;
    }
    Some(Path::new(MOUNT).join(path.trim_start_matches('/')))
}

/// the user's own service, which systemd handed over to this person whole; none where this process isn't below it
pub fn base_of(path: &Path) -> Option<PathBuf> {
    let name = format!("user@{}.service", sys::user_id());
    let base = path
        .ancestors()
        .find(|above| above.file_name().is_some_and(|one| *one == *name))?;
    Some(base.to_path_buf())
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Node(pub PathBuf);

impl Node {
    pub fn below(&self, name: impl AsRef<Path>) -> Node {
        Node(self.0.join(name))
    }

    /// systemd's own, or a plain node of the kernel?
    pub fn is_slice(&self) -> bool {
        self.0.extension().is_some_and(|suffix| suffix == "slice")
    }

    pub fn is_there(&self) -> bool {
        self.0.is_dir()
    }

    /// this node and each one above it that isn't there, down from `base`, each able to count and limit what is below it. a peer
    /// that is over may take an empty one away as we go through it, so it is tried again
    pub fn make_below(&self, base: &Path) -> io::Result<()> {
        for _ in 1..TRIES {
            match self.make_each_below(base) {
                Err(error) if error.kind() == io::ErrorKind::NotFound => {}
                done => return done,
            }
        }
        self.make_each_below(base)
    }

    fn make_each_below(&self, base: &Path) -> io::Result<()> {
        let rest = self
            .0
            .strip_prefix(base)
            .map_err(|_| io::Error::from(io::ErrorKind::InvalidInput))?;
        let mut at = Node(base.to_path_buf());
        for part in rest.components() {
            at.lets_be_counted()?;
            at = at.below(part);
            at.make()?;
        }
        Ok(())
    }

    fn make(&self) -> io::Result<()> {
        crate::place::taken_is_fine(fs::create_dir(&self.0))
    }

    /// what is below this node is counted and may be limited. it is written only where it isn't so yet
    fn lets_be_counted(&self) -> io::Result<()> {
        let now = self.text("cgroup.subtree_control").unwrap_or_default();
        let mut lacks = Vec::new();
        for controller in CONTROLLERS {
            if !now.split_whitespace().any(|one| one == controller) {
                lacks.push(format!("+{controller}"));
            }
        }
        if lacks.is_empty() {
            return Ok(());
        }
        self.put("cgroup.subtree_control", &lacks.join(" "))
    }

    pub fn put(&self, file: &str, text: &str) -> io::Result<()> {
        OpenOptions::new()
            .write(true)
            .open(self.0.join(file))?
            .write_all(text.as_bytes())
    }

    pub fn text(&self, file: &str) -> Option<String> {
        fs::read_to_string(self.0.join(file)).ok()
    }

    /// a file with one figure in it. none for `max`, or where this kernel has no such file
    pub fn figure(&self, file: &str) -> Option<u64> {
        self.text(file)?.trim().parse().ok()
    }

    /// a file with a figure per name
    pub fn figure_of(&self, file: &str, name: &str) -> Option<u64> {
        figure_in(&self.text(file)?, name)
    }

    /// the limits of an invocation: each that can't be written comes back, since it binds no one
    pub fn limit(&self, limits: &Limits) -> Vec<Key> {
        let mut unkept = Vec::new();
        for (key, files) in limits_of(limits) {
            if files
                .iter()
                .any(|(file, text)| self.put(file, text).is_err())
            {
                unkept.push(key);
            }
        }
        unkept
    }

    pub fn adopt(&self, pid: i32) -> io::Result<()> {
        self.put("cgroup.procs", &pid.to_string())
    }

    /// is any process in it, however deep?
    pub fn has_process(&self) -> bool {
        self.figure_of("cgroup.events", "populated").unwrap_or(0) > 0
    }

    /// each process that is in it, however deep
    pub fn pids(&self) -> Vec<i32> {
        let mut pids: Vec<i32> = Vec::new();
        for line in self.text("cgroup.procs").unwrap_or_default().lines() {
            pids.extend(line.parse::<i32>());
        }
        for below in self.nodes_below() {
            pids.extend(below.pids());
        }
        pids
    }

    fn nodes_below(&self) -> Vec<Node> {
        let mut all = Vec::new();
        for entry in fs::read_dir(&self.0).into_iter().flatten().flatten() {
            if entry.file_type().is_ok_and(|kind| kind.is_dir()) {
                all.push(Node(entry.path()));
            }
        }
        all
    }

    /// the kernel ends each process in it at once, one that forks as it is ended too
    pub fn kill(&self) {
        let _ = self.put("cgroup.kill", "1");
    }

    /// till no process is in it, or the span is over. it is woken by the kernel, and never looks in a loop
    pub fn wait_empty(&self, span: Duration) -> bool {
        let until = sys::awake_ns() + span.as_nanos() as u64;
        let Some(events) = Watch::of(self, "cgroup.events") else {
            return true;
        };
        while events.figure("populated").unwrap_or(0) > 0 {
            let left = until.saturating_sub(sys::awake_ns());
            if left == 0 {
                return false;
            }
            sys::wait_any(
                &[(events.as_raw_fd(), sys::CHANGED)],
                Some(Duration::from_nanos(left)),
            );
        }
        true
    }

    /// take it away; false where a process or a node is in it still
    pub fn remove(&self) -> bool {
        match fs::remove_dir(&self.0) {
            Ok(()) => true,
            Err(error) => error.kind() == io::ErrorKind::NotFound,
        }
    }
}

/// what the kernel is told for each key it can keep by itself
fn limits_of(limits: &Limits) -> Vec<(Key, Vec<(&'static str, String)>)> {
    let mut told = Vec::new();
    if let Some(bytes) = limits.count(Key::Ram) {
        // with swap left on, the kernel would move an invocation past its limit to disk, and the box would thrash
        told.push((
            Key::Ram,
            vec![
                ("memory.max", bytes.to_string()),
                ("memory.swap.max", "0".to_string()),
                ("memory.oom.group", "1".to_string()),
            ],
        ));
    }
    if let Some(tasks) = limits.count(Key::Depth) {
        told.push((Key::Depth, vec![("pids.max", tasks.to_string())]));
    }
    if let Some(rate) = limits.count(Key::CpuRate) {
        told.push((Key::CpuRate, vec![("cpu.max", cpu_max_of(rate))]));
    }
    told
}

/// a rate in thousandths of a core → a quota per period, in µs. the kernel takes no quota below 1 ms, so a small
/// rate has a longer period
pub fn cpu_max_of(rate: u64) -> String {
    let period = if rate < 10 { 1_000_000 } else { 100_000 };
    format!("{} {period}", (rate * period / 1000).max(1000))
}

/// a limit of ram as the kernel keeps it, which is by whole pages
pub fn whole_pages_of(bytes: u64) -> u64 {
    const PAGE: u64 = 4096;
    bytes / PAGE * PAGE
}

fn figure_in(text: &str, name: &str) -> Option<u64> {
    text.lines()
        .find_map(|line| line.strip_prefix(name)?.strip_prefix(' '))
        .and_then(|value| value.trim().parse().ok())
}

/// a file of a node that the kernel says has changed
pub struct Watch(File);

impl Watch {
    pub fn of(node: &Node, file: &str) -> Option<Watch> {
        let watch = Watch(File::open(node.0.join(file)).ok()?);
        // it says so of changes since the last read, so there must have been one
        watch.text()?;
        Some(watch)
    }

    fn text(&self) -> Option<String> {
        let mut text = String::new();
        (&self.0).rewind().ok()?;
        (&self.0).read_to_string(&mut text).ok()?;
        Some(text)
    }

    pub fn figure(&self, name: &str) -> Option<u64> {
        figure_in(&self.text()?, name)
    }

    /// of a file with one figure in it
    pub fn whole(&self) -> Option<u64> {
        self.text()?.trim().parse().ok()
    }

    pub fn pressure_us(&self) -> Option<u64> {
        pressure_us_in(&self.text()?)
    }
}

/// how long some process of a node wanted a cpu and had none
pub fn pressure_us_in(text: &str) -> Option<u64> {
    let some = text.lines().find(|line| line.starts_with("some "))?;
    some.rsplit_once("total=")?.1.trim().parse().ok()
}

impl AsRawFd for Watch {
    fn as_raw_fd(&self) -> RawFd {
        self.0.as_raw_fd()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_rate_as_the_kernel_takes_it() {
        assert_eq!(cpu_max_of(500), "50000 100000");
        assert_eq!(cpu_max_of(2000), "200000 100000");
        assert_eq!(cpu_max_of(10), "1000 100000");
        assert_eq!(cpu_max_of(1), "1000 1000000");
    }

    #[test]
    fn a_name_is_whole() {
        let text = "oom 1\noom_kill 3\noom_group_kill 2\n";
        assert_eq!(figure_in(text, "oom_kill"), Some(3));
        assert_eq!(figure_in(text, "oom"), Some(1));
        assert_eq!(figure_in(text, "max"), None);
    }
}
