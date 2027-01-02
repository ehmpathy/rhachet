//! .what = one invocation, from its first process to the last: which budget ran out, who cut it short, or that it ended well
//! .why  = the gate sleeps in one call to the kernel till one of a few things is so. it polls one of them alone, whether a tool
//!   of the box moved work of ours elsewhere, and that seldom. so a watch of an hour costs next to no cpu
#![forbid(unsafe_code)]

use std::fs::File;
use std::io::Read;
use std::os::fd::{AsRawFd, OwnedFd, RawFd};
use std::path::Path;
use std::time::Duration;

use crate::ask::Door;
use crate::away::{AwayUse, Lookout, Stuck, Then};
use crate::boxes::{fd_of, met_by, refused_in, Keeps, Kept};
use crate::budgets::{Key, Limits};
use crate::cgroup::{Node, Watch};
use crate::disk::{Disk, Full, OnFull};
use crate::first::First;
use crate::hook::{note_timed_out, Under};
use crate::invoker::{file_of, Invoker, Sums};
use crate::life::{Life, Reach, Stage, Told};
use crate::limits;
use crate::procs::Proc;
use crate::sys::{self, Exit, SignalSender, Timer};
use crate::width::Place;
use crate::words::{How, SpentBy};

/// how long a first process that ended by itself has its children end too, before one is said to be left
const LAST_OUT_WAIT: Duration = Duration::from_millis(100);
/// from a SIGTERM to the SIGKILL, where a hook's own time ran out and no budget reaches it: as the dispatcher's watchdog has it
const TERM_WAIT: Duration = Duration::from_secs(2);

/// the invocation itself: its nodes, what binds it, and its file
pub struct Subject<'a> {
    pub node: Node,
    pub own: Node,
    pub limits: Limits,
    pub reach: Reach,
    pub life: Life,
    /// does it leave aught up, on purpose?
    pub keeps: Keeps,
    /// the box it is in, where it is a keeper that got one
    pub kept: Option<Kept>,
    pub sums: &'a SumLimits,
    /// just before it could run a line, by `sys::awake_ns`
    pub began: u64,
    /// a hook's own time, by what it declared or by what its event has left
    pub span: Option<Duration>,
    /// the private dir of a hook that is a plain command, which an `rhx` inside it asks whether that time ran out
    pub shell: Option<&'a Path>,
    /// whom a hook's rule was forked from, as it was told before it began
    pub dispatcher: Option<Proc>,
}

/// what two sums allow of ram, and how often each node had met its limit as this began
pub struct SumLimits {
    pub at: Sums,
    pub role: Limits,
    pub repo: Limits,
    met: [u64; 3],
}

impl SumLimits {
    pub fn of(at: Sums, role: Limits, repo: Limits) -> SumLimits {
        // its own node is new, so that one has met none
        let met = [0, met_by(&at.role), met_by(&at.tree)];
        SumLimits {
            at,
            role,
            repo,
            met,
        }
    }

    pub fn reaches(&self) -> bool {
        self.role.has_any_but_disk() || self.repo.has_any_but_disk()
    }
}

/// what the gate has open for as long as it watches
pub struct Eyes<'a> {
    pub signals: &'a File,
    /// readable once whoever started the gate is over
    pub invoker: Option<&'a OwnedFd>,
    /// the hook that this one is an `rhx` inside of
    pub under: Option<&'a Under>,
    pub first: First,
    /// the skill's stderr, where the gate reads that
    pub stderr: Option<Tail>,
    /// its places in each width: ours for as long as they are in here
    pub places: Vec<Place>,
    /// the counter of its writes, where it has a disk key
    pub disk: Option<Disk>,
    /// where a skill in its fence asks for a gate
    pub door: Option<Door>,
}

impl Eyes<'_> {
    /// a skill in its fence calls another, or a hook's shell asks for the fence it is to put on
    fn heed_calls(&mut self) {
        let Some(asked) = self.door.as_ref().and_then(Door::heed) else {
            return;
        };
        if let Some(disk) = &mut self.disk {
            disk.give_fence(&asked);
        }
    }

    fn disk_fds(&self) -> [RawFd; 3] {
        self.disk.as_ref().map_or([-1; 3], Disk::fds)
    }

    /// answer whoever waits to write; what comes back is a write with no room
    fn heed_writes(&mut self, on_full: OnFull) -> Option<Full> {
        self.disk.as_mut()?.turn(on_full)
    }
}

/// the last of a stream, in memory
pub struct Tail {
    from: Option<File>,
    kept: Vec<u8>,
}

impl Tail {
    pub fn of(from: OwnedFd) -> Tail {
        sys::never_wait_on(&from);
        Tail {
            from: Some(File::from(from)),
            kept: Vec::new(),
        }
    }

    pub fn fd(&self) -> RawFd {
        self.from.as_ref().map_or(-1, |from| from.as_raw_fd())
    }

    fn is_open(&self) -> bool {
        self.from.is_some()
    }

    /// all there is to read now
    pub fn take(&mut self) {
        let most = limits::STDERR_KEPT.count as usize;
        let mut part = [0; 65_536];
        while let Some(from) = &mut self.from {
            match from.read(&mut part) {
                Ok(0) => self.from = None,
                Ok(count) => self.kept.extend_from_slice(&part[..count]),
                Err(_) => return,
            }
            // cut only once it is twice as long, so a long stream costs one copy per mebibyte
            if self.kept.len() > 2 * most {
                self.cut(most);
            }
        }
    }

    fn cut(&mut self, most: usize) {
        let over = self.kept.len().saturating_sub(most);
        self.kept.drain(..over);
    }

    pub fn last(mut self) -> Vec<u8> {
        self.take();
        self.cut(limits::STDERR_KEPT.count as usize);
        self.kept
    }
}

/// did the kernel end a process of it at no limit of ours?
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Loss {
    None,
    HostKill,
}

pub struct Outcome {
    pub how: How,
    /// what `rhx` passes on
    pub code: i32,
    pub loss: Loss,
    /// how long it was at work, on a clock that stops as the box sleeps, and as a person has it aside
    pub wall_us: u64,
    /// when it was over, since 1970
    pub ended_ns: u64,
    pub left: Left,
    /// what it used where a tool of the box moved it
    pub away: Option<AwayUse>,
}

/// did it end by itself with a process of it still alive?
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Left {
    None,
    Some,
}

/// a verdict that is known, with its first process still there
struct WayOut {
    how: How,
    code: i32,
    cut: Cut,
}

/// what goes with it, where it won't end by itself
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Cut {
    Whole,
    /// its first process alone: whoever pressed ctrl-c on a keeper wants no more of the call, and its server is no part of that
    First,
}

struct Clocks {
    began: u64,
    /// the count of `time.wall` that binds now, in ms
    wall_ms: Option<u64>,
    /// who gave that wall: its budget as it began, or an init since
    wall_by: WallBy,
    /// time a person had it aside, by ctrl-z
    aside: u64,
    aside_since: Option<u64>,
    wall: Timer,
    cpu: Timer,
    span: Timer,
    grace: Timer,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum WallBy {
    Budget,
    Init,
}

impl Clocks {
    fn start(subject: &Subject) -> std::io::Result<Clocks> {
        let clocks = Clocks {
            began: subject.began,
            wall_ms: subject.limits.count(Key::Wall),
            wall_by: WallBy::Budget,
            aside: 0,
            aside_since: None,
            wall: Timer::new()?,
            cpu: Timer::new()?,
            span: Timer::new()?,
            grace: Timer::new()?,
        };
        clocks.set_wall();
        clocks.set_cpu(subject);
        if let Some(span) = subject.span {
            clocks.span.set(span);
        }
        Ok(clocks)
    }

    fn used_ns(&self) -> u64 {
        let now = self.aside_since.unwrap_or_else(sys::awake_ns);
        now.saturating_sub(self.began + self.aside)
    }

    fn set_wall(&self) {
        match self.wall_ms {
            Some(ms) if self.aside_since.is_none() => {
                self.wall.set(Duration::from_nanos(
                    (ms * 1_000_000).saturating_sub(self.used_ns()),
                ));
            }
            _ => self.wall.stop(),
        }
    }

    /// due at the soonest the total could pass, by as many cores as it may have. so there is no poll
    fn set_cpu(&self, subject: &Subject) -> Within {
        let Some(limit_ms) = subject.limits.count(Key::Cpu) else {
            return Within::Budget;
        };
        let used_us = cpu_used_us(subject);
        if cpu_within(used_us, limit_ms) == Within::Past {
            return Within::Past;
        }
        let left_us = limit_ms.saturating_mul(1000).saturating_sub(used_us);
        let of_box = sys::cores() * 1000;
        let rate = subject
            .limits
            .count(Key::CpuRate)
            .map_or(of_box, |rate| rate.min(of_box))
            .max(1);
        self.cpu
            .set(Duration::from_micros((left_us * 1000 / rate).max(1000)));
        Within::Budget
    }

    fn put_aside(&mut self) {
        if self.aside_since.is_none() {
            self.aside_since = Some(sys::awake_ns());
            self.wall.stop();
        }
    }

    fn go_on(&mut self) {
        if let Some(since) = self.aside_since.take() {
            self.aside += sys::awake_ns() - since;
            self.set_wall();
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
enum Within {
    Budget,
    Past,
}

fn cpu_used_us(subject: &Subject) -> u64 {
    subject.own.figure_of("cpu.stat", "usage_usec").unwrap_or(0)
}

/// one that is right at the value is within it
fn cpu_within(used_us: u64, limit_ms: u64) -> Within {
    match used_us > limit_ms.saturating_mul(1000) {
        true => Within::Past,
        false => Within::Budget,
    }
}

/// watch it to its end. what is left in its node is ended here, and the node is empty as this returns, where a budget reaches it
pub fn watch(subject: &Subject, eyes: &mut Eyes) -> std::io::Result<Outcome> {
    let mut clocks = Clocks::start(subject)?;
    let ram = Watch::of(&subject.own, "memory.events");
    // a fork that its box refused is counted at its own node, or at the box, by the kernel's age: `refused_in`
    let depth = (subject.limits.get(Key::Depth).is_some() || subject.kept.is_some())
        .then(|| Watch::of(&subject.own, "pids.events"))
        .flatten();
    let [box_ram, box_depth] = subject.kept.as_ref().map_or([-1; 2], Kept::fds);
    let mut invoker = eyes.invoker.as_ref().map_or(-1, |fd| fd.as_raw_fd());
    let mut shell = eyes.under.map_or(-1, |under| under.shell_fd());
    let mut way_out: Option<WayOut> = None;
    let mut loss = Loss::None;
    let mut killed_known = 0;
    let mut lookout = Lookout::new(match subject.reach {
        Reach::Reached => Then::TakeBack,
        Reach::Unreached => Then::Count,
    })?;
    let mut stuck = Stuck::None;

    // its invoker had a signal of ours too, and which of the two went first is chance: so what came says how it ended
    let mut heard = false;

    let exit = loop {
        // once its verdict is known, all that is left to wait for is its own end. what stays readable would never let us sleep
        let unless_known = |fd: RawFd| if way_out.is_some() { -1 } else { fd };
        let [asks, scan, pause] = eyes.disk_fds();
        let mut on = vec![
            (eyes.signals.as_raw_fd(), sys::READABLE),
            (eyes.first.fd(), sys::READABLE),
            (
                eyes.stderr.as_ref().map_or(-1, |stderr| stderr.fd()),
                sys::READABLE,
            ),
            (unless_known(invoker), sys::READABLE),
            (unless_known(shell), sys::READABLE),
            (unless_known(clocks.span.as_raw_fd()), sys::READABLE),
            (unless_known(clocks.wall.as_raw_fd()), sys::READABLE),
            (unless_known(clocks.cpu.as_raw_fd()), sys::READABLE),
            (clocks.grace.as_raw_fd(), sys::READABLE),
            (unless_known(fd_of(ram.as_ref())), sys::CHANGED),
            (unless_known(fd_of(depth.as_ref())), sys::CHANGED),
            (asks, sys::READABLE),
            (scan, sys::READABLE),
            (pause, sys::READABLE),
            (eyes.door.as_ref().map_or(-1, Door::fd), sys::READABLE),
            (lookout.timer_fd(), sys::READABLE),
            (unless_known(box_ram), sys::CHANGED),
            (unless_known(box_depth), sys::CHANGED),
        ];
        on.extend(
            lookout
                .fds()
                .into_iter()
                .zip(std::iter::repeat(sys::CHANGED)),
        );
        let due = sys::wait_any(&on, None);
        let [signal, first, stderr, invoker_gone, shell_gone, span, wall, cpu, grace, ram_met, depth_met, asked, scanned, paid, called, look, box_met, box_full, ref moved @ ..] =
            due[..]
        else {
            continue;
        };

        // a node that is over is taken away in no time, so its figures are read before all else
        if moved.contains(&true) {
            lookout.read();
        }
        if look && lookout.turn(&subject.node, &subject.own, eyes.first.pid) == Stuck::Some {
            note_unbound(subject, &mut stuck);
        }

        // its signals come first, so an invoker that a ctrl-c ended too never cuts its last few seconds short
        while signal {
            let Some(came) = sys::next_signal(&eyes.signals) else {
                break;
            };
            match came.signal {
                libc::SIGTSTP => clocks.put_aside(),
                libc::SIGCONT => clocks.go_on(),
                libc::SIGUSR1 => {
                    // a later init may lift or lower what one gave. a budget's own stands till the end
                    if clocks.wall_by == WallBy::Init || clocks.wall_ms.is_none() {
                        clocks.wall_ms = subject.life.wall();
                        clocks.wall_by = WallBy::Init;
                        clocks.set_wall();
                    }
                }
                signal => {
                    heard = true;
                    // once its parent is over, no one can tell whose a moved one was
                    lookout.look(&subject.node, &subject.own, eyes.first.pid);
                    if came.sender == SignalSender::Process {
                        sys::signal_to(eyes.first.pid, signal);
                    }
                    if subject.reach == Reach::Reached && way_out.is_none() {
                        subject.life.verdict(How::Interrupted);
                        // its own trap may take seconds, and whoever pressed the key may call again at once
                        eyes.places.clear();
                        way_out = Some(WayOut {
                            how: How::Interrupted,
                            code: 128 + signal,
                            cut: cut_by_invoker(subject),
                        });
                        clocks.grace.set(limits::SIGNAL_WAIT.span());
                    }
                }
            }
        }
        if stderr {
            if let Some(tail) = &mut eyes.stderr {
                tail.take();
            }
        }
        if first {
            break true;
        }
        if grace {
            if subject.reach == Reach::Reached {
                break false;
            }
            clocks.grace.stop();
            sys::signal_to(eyes.first.pid, libc::SIGKILL);
        }
        if called {
            eyes.heed_calls();
        }
        // one on its way out writes on, as its own trap may have to, and is told of a full disk as any program is
        let on_full = match way_out {
            Some(_) => OnFull::Refuse,
            None => OnFull::Tell,
        };
        let full = if asked || scanned || paid {
            eyes.heed_writes(on_full)
        } else {
            None
        };
        if way_out.is_some() {
            continue;
        }
        if let Some(full) = full {
            subject
                .life
                .figure("broke.iron.disk.size", Some(full.bytes));
            way_out = Some(cut_short(subject, full.how, 0));
            break false;
        }
        // the hook around it is over: by itself, and this one goes on as any that it left would, or by its time
        let hook_timed_out = shell_gone && eyes.under.is_some_and(Under::has_timed_out);
        if shell_gone {
            shell = -1;
        }
        // its shell is the invoker too, more often than not, and why that one went says more than that it did
        if invoker_gone && !hook_timed_out {
            if subject.reach == Reach::Reached {
                way_out = Some(match cut_by_invoker(subject) {
                    Cut::Whole => cut_short(subject, How::Interrupted, 128 + libc::SIGHUP),
                    // what it keeps up is freed by no one here
                    Cut::First => {
                        subject.life.verdict(How::Interrupted);
                        WayOut {
                            how: How::Interrupted,
                            code: 128 + libc::SIGHUP,
                            cut: Cut::First,
                        }
                    }
                });
                break false;
            }
            invoker = -1;
        }
        if span || hook_timed_out {
            if let Some(dir) = subject.shell {
                note_timed_out(dir);
            }
            let out = cut_short(subject, How::TimedOut, 0);
            way_out = Some(out);
            if subject.reach == Reach::Reached {
                break false;
            }
            clocks.span.stop();
            sys::signal_to(eyes.first.pid, libc::SIGTERM);
            clocks.grace.set(TERM_WAIT);
            continue;
        }
        if wall {
            subject
                .life
                .figure("broke.time.wall", Some(clocks.used_ns() / 1_000_000));
            let how = match clocks.wall_by {
                WallBy::Budget => How::Broke(Key::Wall),
                WallBy::Init => How::Interrupted,
            };
            way_out = Some(cut_short(subject, how, 128 + libc::SIGTERM));
            break false;
        }
        if cpu && clocks.set_cpu(subject) == Within::Past {
            way_out = Some(cut_short(subject, How::Broke(Key::Cpu), 0));
            break false;
        }
        if ram_met {
            let killed = ram
                .as_ref()
                .and_then(|ram| ram.figure("oom_kill"))
                .unwrap_or(0);
            if killed > killed_known {
                killed_known = killed;
                match ram_spent(subject) {
                    Some(how) => {
                        way_out = Some(cut_short(subject, how, 0));
                        break false;
                    }
                    None => loss = Loss::HostKill,
                }
            }
        }
        if box_met && subject.kept.as_ref().is_some_and(Kept::is_past_ram) {
            // the box lost a process: this one's, or what it is at work on. either way its work there is lost
            way_out = Some(cut_short(subject, How::BoxKill, 0));
            break false;
        }
        if depth_met || box_full {
            if let Some(how) = past_depth(subject, refused_in(depth.as_ref())) {
                way_out = Some(cut_short(subject, how, 0));
                break false;
            }
        }
    };

    // it is still there: the kernel ends it, and all else in its node, at once
    let cut = way_out.as_ref().map_or(Cut::Whole, |out| out.cut);
    if !exit {
        // and whatever was moved since the last look, wherever that is
        lookout.look(&subject.node, &subject.own, eyes.first.pid);
        match cut {
            Cut::Whole => {
                subject.node.kill();
                lookout.kill();
            }
            Cut::First => sys::signal_to(eyes.first.pid, libc::SIGKILL),
        }
    }
    let ended = eyes.first.exit();
    let (wall_us, ended_ns) = (clocks.used_ns() / 1000, sys::wall_ns());

    let (how, code) = match way_out {
        Some(out) => (out.how, out.code),
        None => {
            // one that ended in the same instant as we heard: its signal is there to read still
            let heard = heard || sys::heard_an_end(eyes.signals);
            let refused = refused_in(depth.as_ref());
            let how = judge(subject, eyes, ended, heard, refused);
            if how == How::Ended && killed_since(subject) > 0 {
                loss = Loss::HostKill;
            }
            // of a peer that a signal ended, no one here knows which it was
            let unknown = if how == How::Interrupted {
                128 + libc::SIGTERM
            } else {
                0
            };
            (how, ended.map_or(unknown, Exit::code))
        }
    };
    let mut left = Left::None;
    // with no budget, a ctrl-c ends its first process alone, and what it left goes on. so its record names that too
    if how == How::Ended || (exit && subject.reach == Reach::Unreached) {
        left = note_left(subject, eyes, &mut lookout);
    }
    if how == How::Ended {
        subject.life.verdict(how);
    }
    // what a keeper leaves up is what it is for, where it ended by itself, or by whoever called
    let stays_up = subject.keeps == Keeps::Up
        && (how == How::Ended || (how == How::Interrupted && (exit || cut == Cut::First)));
    // where we chose to end it, by an init's wall, all of it goes, budget or none
    if !stays_up && (subject.reach == Reach::Reached || !exit) {
        if how == How::Interrupted && subject.node.has_process() {
            note_freed(subject);
        }
        subject.node.kill();
        lookout.kill();
        subject.node.wait_empty(limits::SIGNAL_WAIT.span());
    }
    let away = lookout.used();
    eyes.places.clear();
    drain(subject, eyes);
    Ok(Outcome {
        how,
        code: how.code(code),
        loss,
        wall_us,
        ended_ns,
        left,
        away,
    })
}

/// a budget should bind one that the kernel won't let us take back. so each key it would escape is said to be unkept, once
fn note_unbound(subject: &Subject, stuck: &mut Stuck) {
    if *stuck == Stuck::Some {
        return;
    }
    *stuck = Stuck::Some;
    for key in [Key::Cpu, Key::CpuRate, Key::Ram, Key::Depth] {
        if subject.limits.get(key).is_some() {
            subject.life.note(&["unkept", key.name()]);
        }
    }
}

fn cut_short(subject: &Subject, how: How, code: i32) -> WayOut {
    conclude(subject, how);
    WayOut {
        how,
        code,
        cut: Cut::Whole,
    }
}

/// what goes where whoever called wants no more of it
fn cut_by_invoker(subject: &Subject) -> Cut {
    match subject.keeps {
        Keeps::Up => Cut::First,
        Keeps::Naught => Cut::Whole,
    }
}

/// a verdict and its figures are written before the kill: a gate that dies between the two leaves the strike for a peer to write
fn conclude(subject: &Subject, how: How) {
    let own = &subject.own;
    match how {
        // the kernel was first, so all that is left to read is the most there was
        How::Broke(Key::Ram) | How::RoleSpent(_) | How::RepoSpent(_) => {
            subject
                .life
                .figure("freed.ram", subject.node.figure("memory.peak"));
        }
        _ if subject.reach == Reach::Reached => note_freed(subject),
        _ => {}
    }
    let broke = match how {
        How::Broke(Key::Cpu) => own
            .figure_of("cpu.stat", "usage_usec")
            .and_then(|us| Some(us / 1000)),
        How::Broke(Key::Ram) => own.figure("memory.peak"),
        How::Broke(Key::Depth) => own.figure("pids.peak"),
        _ => None,
    };
    if let How::Broke(key) = how {
        subject.life.figure(&format!("broke.{}", key.name()), broke);
    }
    subject.life.verdict(how);
}

/// what was in use as we ended it
fn note_freed(subject: &Subject) {
    let cache = cache_of(&subject.node);
    let ram = subject
        .node
        .figure("memory.current")
        .and_then(|ram| Some(ram.saturating_sub(cache)));
    subject.life.figure("freed.ram", ram);
    subject
        .life
        .figure("freed.depth", subject.node.figure("pids.current"));
}

/// file cache is given back before the kernel ends anyone, so it is no one's use. shared memory is in that figure, and isn't
pub fn cache_of(node: &Node) -> u64 {
    let file = node.figure_of("memory.stat", "file").unwrap_or(0);
    file.saturating_sub(node.figure_of("memory.stat", "shmem").unwrap_or(0))
}

/// its first process ended, and we had said naught yet: by itself, or by whose hand? `refused` is how many forks its node counted
fn judge(subject: &Subject, eyes: &Eyes, ended: Option<Exit>, heard: bool, refused: u64) -> How {
    // of a peer, no one here knows whether a signal ended it, so it is asked of each
    if !matches!(ended, Some(Exit::Code(_))) {
        // its box was ended with it in there: for a breach that a peer read first, or by an order that is no breach of anyone's
        if let Some(kept) = subject.kept.as_ref().filter(|kept| kept.is_shut()) {
            if kept.has_broken() {
                conclude(subject, How::BoxKill);
                return How::BoxKill;
            }
            subject.life.note(&["shut", "box"]);
            subject.life.verdict(How::Interrupted);
            return How::Interrupted;
        }
        // whoever ends an invocation above says so in its file first, and that one kill ended this one too
        if heard || is_cut_above(&subject.node.0) || is_over_now(eyes) {
            subject.life.verdict(How::Interrupted);
            return How::Interrupted;
        }
    }
    if killed_since(subject) > 0 {
        if let Some(how) = ram_spent(subject) {
            conclude(subject, how);
            return how;
        }
    }
    if let Some(how) = past_depth(subject, refused) {
        conclude(subject, how);
        return how;
    }
    // on a box with no core to spare, its timer and its end may be heard at once. the kernel's count is exact, and a wall read
    // here is not: that would count how late we woke
    let cpu_limit = subject.limits.count(Key::Cpu);
    if cpu_limit.is_some_and(|ms| cpu_within(cpu_used_us(subject), ms) == Within::Past) {
        let how = How::Broke(Key::Cpu);
        conclude(subject, how);
        return how;
    }
    How::Ended
}

fn is_cut_above(node: &Path) -> bool {
    Invoker::all_above(node).iter().skip(1).any(|slug| {
        let told = file_of(slug).and_then(|path| Told::of(&path));
        told.is_some_and(|told| told.stage >= Stage::OnWayOut)
    })
}

fn is_over_now(eyes: &Eyes) -> bool {
    let Some(invoker) = &eyes.invoker else {
        return false;
    };
    sys::wait_any(
        &[(invoker.as_raw_fd(), sys::READABLE)],
        Some(Duration::ZERO),
    )[0]
}

fn killed_since(subject: &Subject) -> u64 {
    subject
        .own
        .figure_of("memory.events", "oom_kill")
        .unwrap_or(0)
}

/// whose limit was met, asked of the kernel: the first node, up from its own, whose own count rose. none: the host itself ran out
fn ram_spent(subject: &Subject) -> Option<How> {
    let sums = &subject.sums;
    let rose = |at: usize, node: &Node| met_by(node) > sums.met[at];
    if rose(0, &subject.own) {
        return Some(How::Broke(Key::Ram));
    }
    if subject.kept.as_ref().is_some_and(Kept::is_past_ram) {
        return Some(How::BoxKill);
    }
    let by = |limits: &Limits| {
        let peak = subject.node.figure("memory.peak").unwrap_or(0);
        match limits.count(Key::Ram) {
            Some(allowed) if peak > allowed / 2 => SpentBy::Itself,
            _ => SpentBy::Peers,
        }
    };
    if rose(1, &sums.at.role) {
        return Some(How::RoleSpent(by(&sums.role)));
    }
    rose(2, &sums.at.tree).then(|| How::RepoSpent(by(&sums.repo)))
}

/// a kernel up to 6.10 counts a refused fork at whoever forked, whichever limit above refused it. so each limit is asked for its most too
fn past_depth(subject: &Subject, of_own: u64) -> Option<How> {
    if let (true, Some(limit)) = (of_own > 0, subject.limits.count(Key::Depth)) {
        let most = subject.own.figure("pids.peak");
        if most.is_none_or(|most| most >= limit) {
            return Some(How::Broke(Key::Depth));
        }
    }
    let kept = subject.kept.as_ref();
    kept.is_some_and(|kept| kept.is_past_depth(of_own))
        .then_some(How::BoxKill)
}

/// what it left alive as it ended by itself, read before anyone ends that. a child that is about to end too has a moment for it
fn note_left(subject: &Subject, eyes: &mut Eyes, lookout: &mut Lookout) -> Left {
    // in its box, what a keeper leaves is that box's
    if subject.kept.is_some() {
        return Left::None;
    }
    let is_out = !subject.node.has_process() || is_out_within(subject, eyes, LAST_OUT_WAIT);
    lookout.read();
    let mut all = lookout.procs();
    if is_out && all.is_empty() {
        return Left::None;
    }
    all.extend(Proc::all_in(&subject.node));
    if let Some(dispatcher) = &subject.dispatcher {
        all = all
            .into_iter()
            .flat_map(|one| [one.told_apart_from(dispatcher)])
            .collect();
    }
    if subject.keeps == Keeps::Up {
        // it had no box to go in, so no limit but its own binds what stays
        for one in &all {
            let (pid, brief) = (one.pid.to_string(), one.brief());
            subject.life.note(&["outside", &pid, &brief]);
        }
        return Left::Some;
    }
    let mut briefs: Vec<String> = all.iter().flat_map(|one| [one.brief()]).collect();
    briefs.sort_unstable();
    briefs.dedup();
    for one in &briefs {
        subject.life.note(&["left", one]);
    }
    if subject.reach == Reach::Reached {
        for one in &all {
            subject.life.append(&one.line());
        }
        note_freed(subject);
    }
    Left::Some
}

/// is its last process over by then? one that has a line to write before it ends is answered still
fn is_out_within(subject: &Subject, eyes: &mut Eyes, span: Duration) -> bool {
    let until = sys::awake_ns() + span.as_nanos() as u64;
    let Some(events) = Watch::of(&subject.node, "cgroup.events") else {
        return true;
    };
    while events.figure("populated").unwrap_or(0) > 0 {
        let left = until.saturating_sub(sys::awake_ns());
        if left == 0 {
            return false;
        }
        let [asks, scan, pause] = eyes.disk_fds();
        sys::wait_any(
            &[
                (events.as_raw_fd(), sys::CHANGED),
                (asks, sys::READABLE),
                (scan, sys::READABLE),
                (pause, sys::READABLE),
            ],
            Some(Duration::from_nanos(left)),
        );
        eyes.heed_writes(OnFull::Refuse);
    }
    true
}

/// the rest of its stderr. where no budget reaches it, one it left alive may write on, and `rhx` waits for that as it always has
fn drain(subject: &Subject, eyes: &mut Eyes) {
    let Some(tail) = &mut eyes.stderr else { return };
    tail.take();
    while subject.reach == Reach::Unreached && tail.is_open() {
        let invoker = eyes.invoker.as_ref().map_or(-1, |fd| fd.as_raw_fd());
        let due = sys::wait_any(
            &[(tail.fd(), sys::READABLE), (invoker, sys::READABLE)],
            None,
        );
        if due[1] {
            return;
        }
        tail.take();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_cpu_total_right_at_its_value_is_within_it() {
        assert_eq!(cpu_within(299_999, 300), Within::Budget);
        assert_eq!(cpu_within(300_000, 300), Within::Budget);
        assert_eq!(cpu_within(300_001, 300), Within::Past);
    }
}
