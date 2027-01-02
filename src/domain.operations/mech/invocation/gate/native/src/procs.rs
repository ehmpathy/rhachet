//! .what = each process in a node, as a person would tell it: its command, how old it is, and what it listens on
//! .why  = one that is ended can't be read any more. so whoever is about to end it reads it first, by this one hand
#![forbid(unsafe_code)]

use std::ffi::OsString;
use std::fs;
use std::path::Path;

use crate::cgroup::Node;
use crate::life::line_of;
use crate::sys;

/// how the kernel's table of unix sockets marks one that listens
const UNIX_LISTENS: &str = "00010000";
/// and how that of tcp does
const TCP_LISTENS: &str = "0A";
/// the most of one command that is told, in bytes
const COMMAND_MOST: usize = 2048;
/// the most processes that are told of one node
const PROCS_MOST: usize = 32;
/// how a shell that runs no program of its own is told
const OWN_SHELL: &str = "a shell of its own";

pub struct Proc {
    pub pid: i32,
    /// how long it is alive
    pub age_ms: u64,
    /// its program and every word after it
    pub words: Vec<String>,
    /// `unix <path>`, or `port <n>`
    pub listens: Vec<String>,
}

/// its command line, word by word. none: it is over, or is the kernel's own
fn words_of(pid: i32) -> Vec<String> {
    let line = fs::read(format!("/proc/{pid}/cmdline")).unwrap_or_default();
    let mut words = Vec::new();
    for word in line
        .split(|byte| *byte == 0)
        .filter(|word| !word.is_empty())
    {
        words.push(String::from_utf8_lossy(word).into_owned());
    }
    words
}

impl Proc {
    pub fn of(pid: i32) -> Option<Proc> {
        let words = words_of(pid);
        if words.is_empty() {
            return None;
        }
        Some(Proc {
            pid,
            age_ms: age_ms_of(pid).unwrap_or(0),
            words,
            listens: listens_of(pid),
        })
    }

    /// each that is in the node, however deep
    pub fn all_in(node: &Node) -> Vec<Proc> {
        node.pids()
            .into_iter()
            .filter_map(Proc::of)
            .take(PROCS_MOST)
            .collect()
    }

    /// a fork has the command line of whoever it came from, till it runs a program. a hook's rule is a fork of its
    /// dispatcher, so a shell that the rule forks would be told as that dispatcher: here it is told as what it is
    pub fn told_apart_from(mut self, dispatcher: &Proc) -> Proc {
        if self.words == dispatcher.words {
            self.words = vec![OWN_SHELL.to_string()];
        }
        self
    }

    /// its program and the one word after it: never the whole line, since a secret may be among its args
    pub fn brief(&self) -> String {
        let program = self.words[0].rsplit('/').next().unwrap_or(&self.words[0]);
        match self.words.get(1) {
            Some(word) => format!("{program} {word}"),
            None => program.to_string(),
        }
    }

    /// all of it, in one line of an invocation's file: for the person who called, and for no record
    pub fn line(&self) -> String {
        let mut command = self.words.join(" ");
        let mut end = command.len().min(COMMAND_MOST);
        while !command.is_char_boundary(end) {
            end -= 1;
        }
        command.truncate(end);
        let (pid, age) = (self.pid.to_string(), self.age_ms.to_string());
        let mut fields = vec!["proc", &pid, &age, &command];
        for one in &self.listens {
            fields.push(one);
        }
        line_of(&fields)
    }
}

/// `mech.gate procs <node>`: the same lines, for whoever tells what is alive in a keeper's box
pub fn procs(args: &[OsString]) -> i32 {
    let [node] = args else {
        return crate::words::CODE_UNABLE;
    };
    for one in Proc::all_in(&Node(Path::new(node).to_path_buf())) {
        print!("{}", one.line());
    }
    0
}

/// the kernel says when it began, in ticks since boot
fn age_ms_of(pid: i32) -> Option<u64> {
    let stat = fs::read_to_string(format!("/proc/{pid}/stat")).ok()?;
    // its name stands in brackets, and may have a space or a bracket of its own
    let after_name = stat.rsplit_once(") ")?.1;
    let ticks: u64 = after_name.split(' ').nth(19)?.parse().ok()?;
    let began_ms = ticks * 1000 / sys::ticks_per_second();
    Some((sys::since_boot_ns() / 1_000_000).saturating_sub(began_ms))
}

fn listens_of(pid: i32) -> Vec<String> {
    let mut sockets = Vec::new();
    for entry in fs::read_dir(format!("/proc/{pid}/fd"))
        .into_iter()
        .flatten()
        .flatten()
    {
        let Ok(target) = fs::read_link(entry.path()) else {
            continue;
        };
        let target = target.to_string_lossy().into_owned();
        sockets.extend(
            target
                .strip_prefix("socket:[")
                .and_then(|rest| rest.strip_suffix(']'))
                .and_then(|inode| Some(inode.to_string())),
        );
    }
    if sockets.is_empty() {
        return Vec::new();
    }
    // by its own view of the net, since a container has another
    let table = |name: &str| fs::read_to_string(format!("/proc/{pid}/net/{name}"));
    let mut all = unix_among(&table("unix").unwrap_or_default(), &sockets);
    for name in ["tcp", "tcp6"] {
        all.extend(ports_among(&table(name).unwrap_or_default(), &sockets));
    }
    all.sort_unstable();
    all.dedup();
    all
}

fn unix_among(table: &str, sockets: &[String]) -> Vec<String> {
    let mut all = Vec::new();
    for line in table.lines().skip(1) {
        let fields: Vec<&str> = line.split_whitespace().collect();
        if let [_, _, _, flags, _, _, inode, path, ..] = fields[..] {
            if flags == UNIX_LISTENS && sockets.iter().any(|one| one == inode) {
                all.push(format!("unix {path}"));
            }
        }
    }
    all
}

fn ports_among(table: &str, sockets: &[String]) -> Vec<String> {
    let mut all = Vec::new();
    for line in table.lines().skip(1) {
        let fields: Vec<&str> = line.split_whitespace().collect();
        if let [_, address, _, TCP_LISTENS, _, _, _, _, _, inode, ..] = fields[..] {
            let port = address
                .rsplit_once(':')
                .and_then(|(_, port)| u16::from_str_radix(port, 16).ok());
            if let (Some(port), true) = (port, sockets.iter().any(|one| one == inode)) {
                all.push(format!("port {port}"));
            }
        }
    }
    all
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn who_listens_by_the_kernels_tables() {
        let sockets = ["11".to_string(), "22".to_string()];
        let unix = "Num RefCount Protocol Flags Type St Inode Path\n\
            0: 00000002 00000000 00010000 0001 01 11 /run/a.sock\n\
            0: 00000003 00000000 00000000 0001 03 22 /run/b.sock\n\
            0: 00000002 00000000 00010000 0001 01 33 /run/c.sock\n\
            0: 00000002 00000000 00010000 0001 01 22\n";
        assert_eq!(unix_among(unix, &sockets), ["unix /run/a.sock"]);
        let tcp = "  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode\n\
            0: 0100007F:1F90 00000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 22 1 0\n\
            1: 0100007F:1F91 00000000:0000 01 00000000:00000000 00:00000000 00000000  1000        0 11 1 0\n";
        assert_eq!(ports_among(tcp, &sockets), ["port 8080"]);
    }

    #[test]
    fn this_very_process() {
        let own = Proc::of(sys::own_pid()).expect("one that is alive");
        assert!(own.age_ms < 600_000, "of {} ms", own.age_ms);
        assert!(own.line().starts_with(&format!("proc\t{}\t", own.pid)));
    }
}
