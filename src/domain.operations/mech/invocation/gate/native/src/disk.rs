//! .what = the write counter of one invocation with a disk key: each write waits here till there is room for it, and its rate is paid
//! .why  = the kernel has no limit on a dir that needs no root. so the gate is asked of each write before it lands, and answers from
//!   the loop it sleeps in anyway: its clocks and its signals go on, however long a scan takes
#![forbid(unsafe_code)]

use std::fs::{self, File, Metadata};
use std::io;
use std::os::fd::{AsRawFd, OwnedFd, RawFd};
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::args::Ask;
use crate::ask::give_fence;
use crate::budgets::{Budgets, Key, Limits};
use crate::cgroup::Node;
use crate::count::{size_of, span_of, Count, Found, Scan, Taken};
use crate::fence::number_of;
use crate::life::Told;
use crate::place::{dir_at, TreeDir};
use crate::sys::{self, Due, Timer, WriteAnswer, WriteAsked};
use crate::text::path_segment;
use crate::words::{How, SpentBy};

/// a wait below this is let go: it costs more than it slows
const PAUSE_LEAST_NS: u64 = 1_000_000;
/// the most that one call may copy from what is no file, as far as we count
const PART_MOST: u64 = 1 << 20;
/// how many writes are answered before the gate looks at all else again
const ANSWERED_AT_ONCE: usize = 64;

pub struct Disk {
    /// the skill's own, its role's, and its repo's: each write is for all three
    counts: [Count; 3],
    written_before: [u64; 3],
    /// when those were read
    before_ns: u64,
    size_limit: Option<u64>,
    rate_limit: Option<u64>,
    /// each file that it was handed open, by its number. they are open here, so no new file ever has one of these
    handed: Vec<(u64, u64)>,
    handed_open: Vec<File>,
    /// the device of files that are in ram alone, and in no dir
    ram: Option<u64>,
    asks: Option<OwnedFd>,
    fence: FenceOf,
    /// the one dir that it writes in, and the one for its temp files in there
    own: PathBuf,
    temp: Option<PathBuf>,
    waiters: Vec<Waiter>,
    scan: Option<(usize, Scan)>,
    /// where processes of this worktree's mechs are, which may have a file open that has no name any more
    nodes: [Node; 2],
    invocations: PathBuf,
    /// up to when its own rate is spent
    spent_till: u64,
    pause: Timer,
    written: u64,
    /// for how long its own rate had a write wait
    slowed_ns: u64,
    slowed_since: Option<u64>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FenceOf {
    None,
    On,
}

/// a write that isn't answered yet
struct Waiter {
    asked: WriteAsked,
    /// how many bytes it writes
    bytes: u64,
    rate: Rate,
    till: Till,
}

/// was each rate above it spent on it? that is done once, however often it waits
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Rate {
    Owed,
    Spent,
}

/// the room that a write has in each of the three, in their order
type Room = Vec<Taken>;

#[derive(Clone, Debug, PartialEq, Eq)]
enum Till {
    /// that count is set right
    Scanned(usize),
    /// what was written before is paid for. and whose rate is it?
    Paid { at: u64, by: RateOf, room: Room },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum RateOf {
    Own,
    Sum,
}

/// a write that no scan found room for
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Full {
    pub how: How,
    /// how much there would be with it
    pub bytes: u64,
}

/// what becomes of a write with no room: the invocation is ended by it, or is on its way out already
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum OnFull {
    Tell,
    Refuse,
}

/// what the three counts say as it is over
#[derive(Clone, Copy, Debug, Default)]
pub struct DiskSeen {
    pub own: DiskUse,
    pub role: DiskUse,
    pub repo: DiskUse,
    /// none where it has no rate of its own
    pub slowed_us: Option<u64>,
}

#[derive(Clone, Copy, Debug, Default)]
pub struct DiskUse {
    /// none where no write ever had it scanned
    pub bytes: Option<u64>,
    /// bytes a second, over its wall
    pub rate: Option<u64>,
}

/// whose dirs are counted
pub struct Whose<'a> {
    pub ask: &'a Ask,
    pub dir: &'a TreeDir,
    pub budgets: &'a Budgets,
    /// the one dir that it writes in
    pub own: &'a Path,
    pub temp: Option<&'a Path>,
    /// the user's own service
    pub base: &'a Path,
}

impl Disk {
    pub fn of(whose: &Whose, limits: &Limits, handed: Vec<File>) -> io::Result<Disk> {
        let at = whose.dir.disk();
        dir_at(&at)?;
        let role = whose.ask.mech.role_address();
        let count = |name: &str, dirs: Vec<PathBuf>| Count::at(at.join(path_segment(name)), dirs);
        let all_of = |sum: &str| -> Vec<PathBuf> {
            let mut dirs = Vec::new();
            for dir in whose.budgets.disk_dirs_of(sum) {
                dirs.push(whose.dir.tree.join(dir));
            }
            dirs.sort_unstable();
            dirs.dedup();
            dirs
        };
        let own = format!("{role}/{}", whose.ask.mech.own);
        let counts = [
            count(&own, vec![whose.own.to_path_buf()])?,
            count(&role, all_of(&role))?,
            count("repo", all_of("*"))?,
        ];
        counts[1].keep_limits(&whose.budgets.of_sum(&role));
        counts[2].keep_limits(&whose.budgets.of_sum("*"));

        let ram = sys::file_in_ram().and_then(|file| file.metadata());
        Ok(Disk {
            written_before: [0, counts[1].written(), counts[2].written()],
            before_ns: sys::awake_ns(),
            counts,
            size_limit: limits.count(Key::DiskSize),
            rate_limit: limits.count(Key::DiskRate),
            handed: handed.iter().filter_map(number_of).collect(),
            handed_open: handed,
            ram: ram.ok().and_then(|stat| Some(stat.dev())),
            asks: None,
            fence: FenceOf::None,
            own: whose.own.to_path_buf(),
            temp: whose.temp.and_then(|temp| Some(temp.to_path_buf())),
            waiters: Vec::new(),
            scan: None,
            nodes: nodes_of_tree(whose.base, &whose.dir.tree8),
            invocations: whose.dir.invocations(),
            spent_till: 0,
            pause: Timer::new()?,
            written: 0,
            slowed_ns: 0,
            slowed_since: None,
        })
    }

    /// each file it was handed, once more, for the fence that lets it write there
    pub fn handed(&self) -> io::Result<Vec<File>> {
        self.handed_open
            .iter()
            .flat_map(|file| [file.try_clone()])
            .collect()
    }

    /// from here on each write of it is asked of us
    pub fn heed(&mut self, asks: OwnedFd) {
        self.asks = Some(asks);
        self.fence = FenceOf::On;
    }

    /// a hook's shell puts its fence on by itself, since no one else can. it does so once
    pub fn give_fence(&mut self, asked: &OwnedFd) {
        if self.fence == FenceOf::On {
            return;
        }
        if let Some(asks) = give_fence(asked, &self.own, self.temp.as_deref()) {
            self.heed(asks);
        }
    }

    /// was there ever a fence? with none, no write was counted, and its disk keys weren't kept
    pub fn fence(&self) -> FenceOf {
        self.fence
    }

    /// what the gate is to sleep on for this
    pub fn fds(&self) -> [RawFd; 3] {
        [
            self.asks.as_ref().map_or(-1, |asks| asks.as_raw_fd()),
            self.scan.as_ref().map_or(-1, |(_, scan)| scan.fd()),
            self.pause.as_raw_fd(),
        ]
    }

    /// do all there is to do now. what comes back is a write with no room, which waits still
    pub fn turn(&mut self, on_full: OnFull) -> Option<Full> {
        if let Some(full) = self.hear_scan(on_full) {
            return Some(full);
        }
        self.let_go_of_paid();
        for _ in 0..ANSWERED_AT_ONCE {
            let Some(asks) = &self.asks else { break };
            match sys::due_on(asks) {
                Due::Read => {
                    if let Some(asked) = sys::next_write(asks) {
                        self.consider(asked);
                    }
                }
                Due::Naught => break,
                // none of it is alive
                Due::Gone => self.asks = None,
            }
        }
        self.scan_where_owed();
        None
    }

    fn answer(&self, asked: &WriteAsked, answer: WriteAnswer) {
        if let Some(asks) = &self.asks {
            sys::answer(asks, asked, answer);
        }
    }

    fn consider(&mut self, asked: WriteAsked) {
        match self.bytes_of(&asked) {
            0 => self.answer(&asked, WriteAnswer::GoOn),
            bytes => self.pass_or_wait(asked, bytes, Rate::Owed),
        }
    }

    /// let it go on, where all three counts have room, and once its rate is paid
    fn pass_or_wait(&mut self, asked: WriteAsked, bytes: u64, rate: Rate) {
        let taken = match self.counts.iter().position(Count::owes_scan) {
            Some(at) => Err(at),
            // a file written over in place gains less than what is written. to ask how much costs more than to count
            None => self
                .take(bytes)
                .or_else(|_| self.take(self.growth_of(&asked, bytes))),
        };
        let (rate, till) = match (taken, rate) {
            (Err(at), rate) => (rate, Till::Scanned(at)),
            (Ok(_), Rate::Spent) => return self.answer(&asked, WriteAnswer::GoOn),
            (Ok(room), Rate::Owed) => match self.pay(bytes) {
                Some((at, by)) => (Rate::Spent, Till::Paid { at, by, room }),
                None => return self.answer(&asked, WriteAnswer::GoOn),
            },
        };
        self.waiters.push(Waiter {
            asked,
            bytes,
            rate,
            till,
        });
        self.set_pause();
    }

    /// room in each of the three, or in none; and then which one has none
    fn take(&self, bytes: u64) -> Result<Room, usize> {
        let mut room = Vec::with_capacity(self.counts.len());
        for (at, count) in self.counts.iter().enumerate() {
            let Some(taken) = count.take(bytes, self.size_limit_at(at)) else {
                self.give_back(&room);
                return Err(at);
            };
            room.push(taken);
        }
        Ok(room)
    }

    fn give_back(&self, room: &[Taken]) {
        for (count, taken) in self.counts.iter().zip(room) {
            count.give_back(taken);
        }
    }

    /// has a write that waited its room still? a scan that began since left it out of its count, as no byte of it was there. so
    /// it is taken anew there, or the write would go on with no one to count it
    fn keep(&self, mut room: Room) -> Result<(), usize> {
        for (at, count) in self.counts.iter().enumerate() {
            if count.has(&room[at]) {
                continue;
            }
            let Some(taken) = count.take(room[at].bytes, self.size_limit_at(at)) else {
                self.give_back(&room);
                return Err(at);
            };
            room[at] = taken;
        }
        Ok(())
    }

    fn size_limit_at(&self, at: usize) -> Option<u64> {
        match at {
            0 => self.size_limit,
            _ => self.counts[at].size_limit(),
        }
    }

    /// spend it of each rate above it: till when it is to wait, and for whose. none, where it need not
    fn pay(&mut self, bytes: u64) -> Option<(u64, RateOf)> {
        self.written += bytes;
        for count in &self.counts {
            count.note_written(bytes);
        }
        let now = sys::awake_ns();
        let mut own = now;
        if let Some(rate) = self.rate_limit {
            own = self.spent_till.max(now);
            self.spent_till = own + span_of(bytes, rate);
        }
        let mut sum = now;
        for count in &self.counts[1..] {
            if let Some(rate) = count.rate_limit() {
                sum = sum.max(count.spend(bytes, rate));
            }
        }
        let (at, by) = if own >= sum {
            (own, RateOf::Own)
        } else {
            (sum, RateOf::Sum)
        };
        (at > now + PAUSE_LEAST_NS).then_some((at, by))
    }

    /// the waiters that this is so of, off the list
    fn waiters_that(&mut self, is_so: impl Fn(&Waiter) -> bool) -> Vec<Waiter> {
        let (so, rest) = std::mem::take(&mut self.waiters)
            .into_iter()
            .partition(is_so);
        self.waiters = rest;
        so
    }

    fn let_go_of_paid(&mut self) {
        let now = sys::awake_ns();
        let due =
            self.waiters_that(|waiter| matches!(waiter.till, Till::Paid { at, .. } if at <= now));
        if due.is_empty() {
            return;
        }
        for waiter in due {
            let kept = match waiter.till {
                Till::Paid { room, .. } => self.keep(room),
                Till::Scanned(at) => Err(at),
            };
            match kept {
                Ok(()) => self.answer(&waiter.asked, WriteAnswer::GoOn),
                Err(at) => self.waiters.push(Waiter {
                    till: Till::Scanned(at),
                    ..waiter
                }),
            }
        }
        self.set_pause();
    }

    /// the clock for the next one that is paid, and how long its own rate has it slowed
    fn set_pause(&mut self) {
        let now = sys::awake_ns();
        let mut next: Option<u64> = None;
        let mut by_own = false;
        for waiter in &self.waiters {
            if let Till::Paid { at, by, .. } = waiter.till {
                next = Some(next.map_or(at, |next| next.min(at)));
                by_own |= by == RateOf::Own;
            }
        }
        match next {
            Some(at) => self.pause.set(Duration::from_nanos(at.saturating_sub(now))),
            None => self.pause.stop(),
        }
        match (self.slowed_since, by_own) {
            (None, true) => self.slowed_since = Some(now),
            (Some(since), false) => {
                self.slowed_ns += now - since;
                self.slowed_since = None;
            }
            _ => {}
        }
    }

    /// one at a time, for whoever waits the longest
    fn scan_where_owed(&mut self) {
        while self.scan.is_none() {
            let next = self.waiters.iter().find_map(|waiter| match waiter.till {
                Till::Scanned(at) => Some((at, self.growth_of(&waiter.asked, waiter.bytes))),
                Till::Paid { .. } => None,
            });
            let Some((at, needs)) = next else { return };
            let nodes = || all_nodes(&self.nodes, &self.invocations);
            match self.counts[at].scan(needs, self.size_limit_at(at), nodes) {
                Ok(scan) => self.scan = Some((at, scan)),
                // no child could be made, so no one can say whether there is room
                Err(_) => self.refuse_all_at(at),
            }
        }
    }

    /// each that waits for that count fails, as on a full disk
    fn refuse_all_at(&mut self, at: usize) {
        for waiter in self.waiters_that(|waiter| waiter.till == Till::Scanned(at)) {
            self.answer(&waiter.asked, WriteAnswer::NoRoom);
        }
    }

    /// a scan is done: each write that waited for it has room by now, or there is none
    fn hear_scan(&mut self, on_full: OnFull) -> Option<Full> {
        let (at, scan) = self.scan.as_mut()?;
        let at = *at;
        if !sys::wait_any(&[(scan.fd(), sys::READABLE)], Some(Duration::ZERO))[0] {
            return None;
        }
        let there = match scan.found() {
            Found::Bytes(bytes) => bytes,
            Found::LookAgain => 0,
            Found::None => {
                self.scan = None;
                self.refuse_all_at(at);
                return None;
            }
        };
        self.scan = None;
        let mut full = None;
        for waiter in self.waiters_that(|waiter| waiter.till == Till::Scanned(at)) {
            let with_it = there.saturating_add(self.growth_of(&waiter.asked, waiter.bytes));
            if self.size_limit_at(at).is_none_or(|limit| with_it <= limit) {
                self.pass_or_wait(waiter.asked, waiter.bytes, waiter.rate);
                continue;
            }
            match on_full {
                OnFull::Tell => {
                    full = full.or(Some(self.full_at(at, with_it)));
                    self.waiters.push(waiter);
                }
                OnFull::Refuse => self.answer(&waiter.asked, WriteAnswer::NoRoom),
            }
        }
        full
    }

    fn full_at(&self, at: usize, bytes: u64) -> Full {
        let by = match self.size_limit_at(at) {
            Some(limit) if self.written > limit / 2 => SpentBy::Itself,
            _ => SpentBy::Peers,
        };
        let how = match at {
            0 => How::Broke(Key::DiskSize),
            1 => How::RoleSpent(by),
            _ => How::RepoSpent(by),
        };
        Full { how, bytes }
    }

    pub fn seen(&self, wall_us: u64) -> DiskSeen {
        let use_of = |at: usize| {
            let count = &self.counts[at];
            // a sum is of its peers too, and they write on till it is read: so its rate is over the span between its reads
            let (written, span_us) = match at {
                0 => (self.written, wall_us),
                _ => (
                    count.written().saturating_sub(self.written_before[at]),
                    sys::awake_ns().saturating_sub(self.before_ns) / 1000,
                ),
            };
            let rate = u128::from(written) * 1_000_000 / u128::from(span_us.max(1));
            DiskUse {
                bytes: (!count.owes_scan()).then(|| count.bytes()),
                rate: u64::try_from(rate).ok(),
            }
        };
        let now = sys::awake_ns();
        let slowed_ns = self.slowed_ns + self.slowed_since.map_or(0, |since| now - since);
        DiskSeen {
            own: use_of(0),
            role: use_of(1),
            repo: use_of(2),
            slowed_us: self.rate_limit.and(Some(slowed_ns / 1000)),
        }
    }

    // ---- how much a write is ----

    /// a file on disk that isn't its invoker's; none for a pipe, a terminal, a socket, and a file in ram
    fn file_at(&self, pid: i32, fd: u64) -> Option<Metadata> {
        let stat = fs::metadata(format!("/proc/{pid}/fd/{}", fd as i32)).ok()?;
        let is_its_own = stat.is_file()
            && Some(stat.dev()) != self.ram
            && !self.handed.contains(&(stat.dev(), stat.ino()));
        is_its_own.then_some(stat)
    }

    /// how many bytes this call may write to a file of its own, which is 0 for each other file
    fn bytes_of(&self, asked: &WriteAsked) -> u64 {
        let (pid, words) = (asked.pid, &asked.words);
        let into = |fd: u64| self.file_at(pid, fd).is_some();
        match asked.call {
            libc::SYS_write | libc::SYS_pwrite64 if into(words[0]) => words[2],
            libc::SYS_writev | libc::SYS_pwritev | libc::SYS_pwritev2 if into(words[0]) => {
                parts_size(pid, words[1], words[2])
            }
            libc::SYS_ftruncate => self
                .file_at(pid, words[0])
                .map_or(0, |stat| words[1].saturating_sub(stat.len())),
            // by a path, which we don't read: one that cuts a file short counts as if that grew, till the next scan
            libc::SYS_truncate => words[1],
            libc::SYS_fallocate if words[1] & FREES == 0 && into(words[0]) => words[3],
            libc::SYS_sendfile if into(words[0]) => part_from(pid, words[1], words[2], words[3]),
            libc::SYS_copy_file_range | libc::SYS_splice if into(words[2]) => {
                part_from(pid, words[0], words[1], words[4])
            }
            _ => 0,
        }
    }

    /// how many bytes there would be more. what is written in place adds none
    fn growth_of(&self, asked: &WriteAsked, bytes: u64) -> u64 {
        let (pid, words) = (asked.pid, &asked.words);
        let (fd, from) = match asked.call {
            libc::SYS_write | libc::SYS_writev | libc::SYS_sendfile => (words[0], None),
            libc::SYS_pwrite64 | libc::SYS_pwritev => (words[0], Some(words[3])),
            // -1: from where it stands
            libc::SYS_pwritev2 => (words[0], Some(words[3]).filter(|at| *at != u64::MAX)),
            libc::SYS_fallocate if words[1] & SHIFTS == 0 => (words[0], Some(words[2])),
            libc::SYS_copy_file_range | libc::SYS_splice => (words[2], number_at(pid, words[3])),
            _ => return bytes,
        };
        let Some(stat) = self.file_at(pid, fd) else {
            return bytes;
        };
        let open = OpenAt::of(pid, fd);
        // the kernel puts it at the end then, whatever place the call names: by how the file is open, or by a flag of this one call
        let at_end = match asked.call {
            libc::SYS_fallocate => false,
            libc::SYS_pwritev2 => open.appends || words[5] & libc::RWF_APPEND as u64 != 0,
            _ => open.appends,
        };
        let from = if at_end {
            stat.len()
        } else {
            from.unwrap_or(open.place)
        };
        let till = from.saturating_add(bytes);
        till.saturating_sub(size_of(&stat)).min(bytes)
    }
}

/// the two nodes that a worktree's mechs run below
fn nodes_of_tree(base: &Path, tree8: &str) -> [Node; 2] {
    [
        Node(base.join("rhachet").join(tree8)),
        Node(
            base.join("rhachet.slice")
                .join(format!("rhachet-{tree8}.slice")),
        ),
    ]
}

/// those two, and the node of each invocation of this worktree that was called from another one, and so is in there. a box may
/// have any number of other worktrees, and no scan looks through those
fn all_nodes(of_tree: &[Node], invocations: &Path) -> Vec<Node> {
    let mut all = of_tree.to_vec();
    for entry in fs::read_dir(invocations).into_iter().flatten().flatten() {
        let Some(node) = Told::of(&entry.path()).and_then(|told| told.node) else {
            continue;
        };
        if !all.iter().any(|above| node.starts_with(&above.0)) {
            all.push(Node(node));
        }
    }
    all
}

/// `fallocate` that takes room away: to punch a hole, and to cut a part out
const FREES: u64 = 0x02 | 0x08;
/// and the one that moves the rest further on
const SHIFTS: u64 = 0x20;

fn number_at(pid: i32, at: u64) -> Option<u64> {
    match at {
        0 => None,
        _ => sys::numbers_at(pid, at, 1)?.first().copied(),
    }
}

/// how a process has a file open
struct OpenAt {
    /// where its next read is from, and its next write goes to where it doesn't append
    place: u64,
    /// does each write of it go to the end?
    appends: bool,
}

impl OpenAt {
    fn of(pid: i32, fd: u64) -> OpenAt {
        let told =
            fs::read_to_string(format!("/proc/{pid}/fdinfo/{}", fd as i32)).unwrap_or_default();
        let field = |name: &str| {
            Some(
                told.lines()
                    .find_map(|line| line.strip_prefix(name))?
                    .trim(),
            )
        };
        let flags = field("flags:").and_then(|flags| i32::from_str_radix(flags, 8).ok());
        OpenAt {
            place: field("pos:").and_then(|at| at.parse().ok()).unwrap_or(0),
            appends: flags.is_some_and(|flags| flags & libc::O_APPEND != 0),
        }
    }
}

/// a write in parts: how much they are together. what is in a process that isn't ours to read counts as one large part
fn parts_size(pid: i32, at: u64, count: u64) -> u64 {
    let count = count.min(1024) as usize;
    let Some(numbers) = sys::numbers_at(pid, at, count * 2) else {
        return PART_MOST;
    };
    let mut size = 0u64;
    for part in numbers.chunks_exact(2) {
        size = size.saturating_add(part[1]);
    }
    size
}

/// a copy: at most what is left of the file it is from
fn part_from(pid: i32, fd: u64, place: u64, most: u64) -> u64 {
    match fs::metadata(format!("/proc/{pid}/fd/{}", fd as i32)) {
        Ok(stat) if stat.is_file() => {
            let from = number_at(pid, place).unwrap_or_else(|| OpenAt::of(pid, fd).place);
            most.min(stat.len().saturating_sub(from))
        }
        _ => most.min(PART_MOST),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};

    /// a counter with no limits, over a dir of its own
    fn disk_in(dir: &Path) -> Disk {
        let count = |name: &str| Count::at(dir.join(name), Vec::new()).expect("a count");
        Disk {
            counts: [count("own"), count("role"), count("repo")],
            written_before: [0; 3],
            before_ns: 0,
            size_limit: None,
            rate_limit: None,
            handed: Vec::new(),
            handed_open: Vec::new(),
            ram: None,
            asks: None,
            fence: FenceOf::None,
            own: dir.to_path_buf(),
            temp: None,
            waiters: Vec::new(),
            scan: None,
            nodes: nodes_of_tree(dir, "0a1b2c3d"),
            invocations: dir.join("invocations"),
            spent_till: 0,
            pause: Timer::new().expect("a timer"),
            written: 0,
            slowed_ns: 0,
            slowed_since: None,
        }
    }

    #[test]
    fn a_scan_looks_through_no_other_worktree() {
        let dir = std::env::temp_dir().join(format!("gate-disk-nodes-{}", sys::own_pid()));
        let told = dir.join("invocations");
        fs::create_dir_all(&told).expect("a dir");
        let base = Path::new("/base");
        let own = nodes_of_tree(base, "0a1b2c3d");
        // the third was called by a mech of another worktree, and is in there. whatever else is in there is that one's own
        let called = base.join("rhachet/ffffffff/a.b/skill=c/11111111-1-1");
        for (name, node) in [
            ("one", own[0].0.join("a.b/skill=c/22222222-1-1")),
            ("two", own[1].0.join("a.b/skill=c/33333333-1-1")),
            ("three", called.clone()),
        ] {
            let node = node.display();
            let line =
                format!("invocation\ts\tskill://a\tcall\t-\t-\t-\t-\t5\t{node}\tyes\nbegan\n");
            fs::write(told.join(name), line).expect("a file");
        }
        let mut paths = Vec::new();
        for node in all_nodes(&own, &told) {
            paths.push(node.0);
        }
        assert_eq!(
            paths,
            [
                base.join("rhachet/0a1b2c3d"),
                base.join("rhachet.slice/rhachet-0a1b2c3d.slice"),
                called,
            ]
        );
        fs::remove_dir_all(&dir).expect("gone");
    }

    /// a write has its room, and waits for its rate. a peer's scan finds no byte of it, and then its rate is paid
    #[test]
    fn a_write_that_waits_keeps_its_room_through_a_scan() {
        let dir = std::env::temp_dir().join(format!("gate-disk-room-{}", sys::own_pid()));
        fs::create_dir_all(&dir).expect("a dir");
        let mut disk = disk_in(&dir);
        disk.size_limit = Some(100);
        let scan = |disk: &Disk| {
            let mut scan = disk.counts[0]
                .scan(1, Some(0), Vec::new)
                .expect("a scan");
            assert_eq!(scan.found(), Found::Bytes(0));
        };
        let bytes_of = |disk: &Disk| disk.counts.each_ref().map(Count::bytes);

        let room = disk.take(60).expect("room");
        scan(&disk);
        assert_eq!(disk.keep(room), Ok(()));
        assert_eq!(bytes_of(&disk), [60, 60, 60]);
        // it has all of it, so none is taken anew
        let room = disk.take(0).expect("room");
        assert_eq!(disk.keep(room), Ok(()));
        assert_eq!(bytes_of(&disk), [60, 60, 60]);

        // a peer took that room by then: this one has none in any of the three
        scan(&disk);
        let room = disk.take(60).expect("room");
        scan(&disk);
        assert!(disk.counts[0].take(50, Some(100)).is_some());
        assert_eq!(disk.keep(room), Err(0));
        assert_eq!(bytes_of(&disk), [50, 60, 60]);
        fs::remove_dir_all(&dir).expect("gone");
    }

    #[test]
    fn a_write_at_a_place_of_a_file_that_only_grows() {
        let dir = std::env::temp_dir().join(format!("gate-disk-{}", sys::own_pid()));
        fs::create_dir_all(&dir).expect("a dir");
        let disk = disk_in(&dir);
        let path = dir.join("file");
        fs::write(&path, [1; 100_000]).expect("a file");
        let plain = File::options().write(true).open(&path).expect("it");
        let mut grows = File::options()
            .read(true)
            .append(true)
            .open(&path)
            .expect("it");
        let growth = |file: &File, call: libc::c_long, words: [u64; 5]| {
            let [second, third, fourth, fifth, sixth] = words;
            let fd = file.as_raw_fd() as u64;
            let words = [fd, second, third, fourth, fifth, sixth];
            disk.growth_of(&WriteAsked::of_own(call, words), 50_000)
        };
        // the last block it has may have room for some of it
        let there = size_of(&fs::metadata(&path).expect("it"));
        let more = 150_000 - there;
        assert!(more > 0);
        // in place it adds none. in one that appends, linux passes that place by
        let at_ten = [0, 50_000, 10, 0, 0];
        assert_eq!(growth(&plain, libc::SYS_pwrite64, at_ten), 0);
        assert_eq!(growth(&grows, libc::SYS_pwrite64, at_ten), more);
        assert_eq!(growth(&grows, libc::SYS_pwritev, at_ten), more);
        // and one call may ask for the same by a flag
        let by_flag = [0, 50_000, 10, 0, libc::RWF_APPEND as u64];
        assert_eq!(growth(&plain, libc::SYS_pwritev2, at_ten), 0);
        assert_eq!(growth(&plain, libc::SYS_pwritev2, by_flag), more);
        // room that is there already is there, however the file is open
        let room = [0, 10, 50_000, 0, 0];
        assert_eq!(growth(&grows, libc::SYS_fallocate, room), 0);

        // a copy from such a file reads on from where it stands, not from its end
        grows.read_exact(&mut [0; 40_000]).expect("a part");
        let left = part_from(sys::own_pid(), grows.as_raw_fd() as u64, 0, 1 << 20);
        assert_eq!(left, 60_000);
        grows.write_all(b".").expect("a byte");
        assert_eq!(fs::metadata(&path).expect("it").len(), 100_001);
        fs::remove_dir_all(&dir).expect("gone");
    }
}
