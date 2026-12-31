//! .what = mech.gate.probe.c again, in rust: the same args, the same verdict line, the same exits
//! .why  = so the two are compared by what they do, on the same runs, and not by what is said of either
//! .note = probe code, start mode alone. std and no crate, so it builds with no network. each kernel call that std lacks is in `sys`
//!
//! usage: gate <parent-node> <run-name> <wall-ms> <cpu-ms> <ram-bytes> <pids> <lock-dir|-> <width> -- cmd args...

// rust's own start ignores SIGPIPE, and by then no one can tell what the caller had. so its start is left out, and each signal stays as it came
#![no_main]

use std::ffi::CString;
use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::os::fd::{AsRawFd, FromRawFd, OwnedFd};
use std::path::Path;
use std::process::exit;
use std::time::{SystemTime, UNIX_EPOCH};

/// the one place with `unsafe`: each function takes and gives owned or borrowed values, so no caller needs it
mod sys {
    use std::ffi::{c_char, c_int, c_long, c_short, c_uint, c_ulong, CString};
    use std::os::fd::{AsRawFd, FromRawFd, OwnedFd};

    #[repr(C)]
    pub struct PollFd {
        pub fd: c_int,
        pub events: c_short,
        pub revents: c_short,
    }
    #[repr(C)]
    #[derive(Default)]
    struct CloneArgs {
        flags: u64,
        pidfd: u64,
        child_tid: u64,
        parent_tid: u64,
        exit_signal: u64,
        stack: u64,
        stack_size: u64,
        tls: u64,
        set_tid: u64,
        set_tid_size: u64,
        cgroup: u64,
    }
    #[repr(C)]
    #[derive(Default)]
    struct TimeSpec {
        sec: i64,
        nsec: i64,
    }
    #[repr(C)]
    #[derive(Default)]
    struct TimerSpec {
        every: TimeSpec,
        first: TimeSpec,
    }

    extern "C" {
        fn syscall(num: c_long, ...) -> c_long;
        fn getppid() -> c_int;
        fn poll(fds: *mut PollFd, count: c_ulong, wait_ms: c_int) -> c_int;
        fn waitpid(pid: c_int, status: *mut c_int, options: c_int) -> c_int;
        fn flock(fd: c_int, how: c_int) -> c_int;
        fn execvp(file: *const c_char, argv: *const *const c_char) -> c_int;
        fn _exit(code: c_int) -> !;
        fn close(fd: c_int) -> c_int;
        fn timerfd_create(clock: c_int, flags: c_int) -> c_int;
        fn timerfd_settime(fd: c_int, flags: c_int, new: *const TimerSpec, old: *mut TimerSpec) -> c_int;    }

    pub const POLLIN: c_short = 1;
    pub const POLLPRI: c_short = 2;

    pub fn parent_pidfd() -> Option<OwnedFd> {
        let fd = unsafe { syscall(434, getppid(), 0 as c_uint) } as c_int;
        (fd >= 0).then(|| unsafe { OwnedFd::from_raw_fd(fd) })
    }

    pub fn timer(ms: i64) -> OwnedFd {
        let at = TimerSpec {
            every: TimeSpec::default(),
            first: TimeSpec { sec: ms / 1000, nsec: (ms % 1000) * 1_000_000 },
        };
        unsafe {
            let fd = timerfd_create(1, 0o2000000);
            timerfd_settime(fd, 0, &at, std::ptr::null_mut());
            OwnedFd::from_raw_fd(fd)
        }
    }

    pub fn lock_now(fd: &impl AsRawFd) -> bool {
        unsafe { flock(fd.as_raw_fd(), 2 | 4) == 0 }
    }

    /// start `argv` inside the cgroup that `node` is
    pub fn start_in(node: &impl AsRawFd, argv: &[CString]) -> Option<(c_int, OwnedFd)> {
        let mut words: Vec<*const c_char> = argv.iter().map(|word| word.as_ptr()).collect();
        words.push(std::ptr::null());
        let mut pidfd: c_int = -1;
        let how = CloneArgs {
            flags: 0x2_0000_0000 | 0x1000,
            pidfd: &mut pidfd as *mut c_int as u64,
            exit_signal: 17,
            cgroup: node.as_raw_fd() as u64,
            ..Default::default()
        };
        unsafe {
            let pid = syscall(435, &how as *const CloneArgs, std::mem::size_of::<CloneArgs>()) as c_int;
            if pid < 0 {
                return None;
            }
            if pid == 0 {
                close(3);
                execvp(words[0], words.as_ptr());
                _exit(127);
            }
            Some((pid, OwnedFd::from_raw_fd(pidfd)))
        }
    }

    pub fn wait_any(on: &mut [PollFd], wait_ms: c_int) {
        unsafe { poll(on.as_mut_ptr(), on.len() as c_ulong, wait_ms) };
    }

    pub fn exit_of(pid: c_int) -> c_int {
        let mut status = 0;
        unsafe { waitpid(pid, &mut status, 0) };
        match status & 0x7f {
            0 => (status >> 8) & 0xff,
            by_signal => 128 + by_signal,
        }
    }
}

#[derive(Clone, Copy, PartialEq)]
enum End {
    Ran,
    Wall,
    Cpu,
    Ram,
    Depth,
    ParentGone,
    Orphan,
}

impl End {
    fn word(self) -> &'static str {
        match self {
            End::Ran => "ran",
            End::Wall => "time.wall",
            End::Cpu => "time.cpu",
            End::Ram => "iron.ram.size",
            End::Depth => "proc.depth",
            End::ParentGone => "parent.dead",
            End::Orphan => "orphan",
        }
    }
}

fn put(dir: &Path, file: &str, text: &str) {
    if let Ok(mut open) = OpenOptions::new().write(true).open(dir.join(file)) {
        if let Err(cause) = open.write_all(text.as_bytes()) {
            eprintln!("gate: {file}: {cause}");
        }
    }
}

fn figure(dir: &Path, file: &str) -> i64 {
    fs::read_to_string(dir.join(file)).ok().and_then(|text| text.trim().parse().ok()).unwrap_or(-1)
}

fn field(dir: &Path, file: &str, key: &str) -> i64 {
    let Ok(text) = fs::read_to_string(dir.join(file)) else { return -1 };
    text.lines()
        .filter_map(|line| line.split_once(' '))
        .find(|(name, _)| *name == key)
        .and_then(|(_, value)| value.trim().parse().ok())
        .unwrap_or(-1)
}

fn watch(dir: &Path, file: &str) -> Option<File> {
    let mut open = File::open(dir.join(file)).ok()?;
    open.read(&mut [0u8; 512]).ok()?;
    Some(open)
}

fn take_place(dir: &str, width: usize) -> Option<File> {
    (0..width).find_map(|place| {
        let path = Path::new(dir).join(format!("{place}.lock"));
        let open = OpenOptions::new().create(true).truncate(false).read(true).write(true).open(path).ok()?;
        sys::lock_now(&open).then_some(open)
    })
}

fn now() -> f64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|since| since.as_secs_f64()).unwrap_or(0.0)
}

fn on(fd: Option<i32>, events: i16) -> sys::PollFd {
    sys::PollFd { fd: fd.unwrap_or(-1), events, revents: 0 }
}

#[no_mangle]
pub extern "C" fn main(_count: i32, _words: *const *const u8) -> i32 {
    let args: Vec<String> = std::env::args().collect();
    if args.len() < 11 {
        exit(2);
    }
    let cap = |at: usize| args[at].parse::<i64>().unwrap_or(0);
    let (wall, cpu, ram, pids) = (cap(3), cap(4), cap(5), cap(6));
    let parent = sys::parent_pidfd();
    let mut words = unsafe { File::from(OwnedFd::from_raw_fd(3)) };

    // the 16 marker paths a start must check
    for at in 0..16 {
        let marker = format!("/run/rhachet.absent/quarantine/repo=ehmpathy/role=mechanic/skill=x/{at}.json");
        if Path::new(&marker).exists() {
            exit(2);
        }
    }

    let _place = if args[7] == "-" {
        None
    } else {
        let Some(place) = take_place(&args[7], cap(8) as usize) else {
            let _ = words.write_all(b"refused proc.width\n");
            exit(2)
        };
        Some(place)
    };

    // the run's node, and a leaf for its own processes: a callee's node sits beside that leaf
    let run = Path::new(&args[1]).join(&args[2]);
    let own = run.join("own");
    if fs::create_dir(&run).is_err() {
        exit(1);
    }
    put(&run, "cgroup.subtree_control", "+cpu +memory +pids");
    if fs::create_dir(&own).is_err() {
        exit(1);
    }
    if ram > 0 {
        put(&own, "memory.max", &ram.to_string());
        put(&own, "memory.swap.max", "0");
        put(&own, "memory.oom.group", "1");
    }
    if pids > 0 {
        put(&own, "pids.max", &pids.to_string());
    }

    let argv: Vec<CString> = args[10..].iter().filter_map(|word| CString::new(word.as_str()).ok()).collect();
    let started = File::open(&own).ok().and_then(|node| sys::start_in(&node, &argv));
    let Some((child, child_fd)) = started else { exit(1) };

    let depth_events = (pids > 0).then(|| watch(&own, "pids.events")).flatten();
    let ram_events = (ram > 0).then(|| watch(&own, "memory.events")).flatten();
    let wall_timer = (wall > 0).then(|| sys::timer(wall));
    let mut cpu_timer = (cpu > 0).then(|| sys::timer(cpu));

    let mut end = loop {
        let mut all = [
            on(Some(child_fd.as_raw_fd()), sys::POLLIN),
            on(parent.as_ref().map(|fd| fd.as_raw_fd()), sys::POLLIN),
            on(depth_events.as_ref().map(|fd| fd.as_raw_fd()), sys::POLLPRI),
            on(ram_events.as_ref().map(|fd| fd.as_raw_fd()), sys::POLLPRI),
            on(wall_timer.as_ref().map(|fd| fd.as_raw_fd()), sys::POLLIN),
            on(cpu_timer.as_ref().map(|fd| fd.as_raw_fd()), sys::POLLIN),
        ];
        sys::wait_any(&mut all, -1);
        let told = |at: usize| all[at].revents != 0;
        if told(1) {
            break End::ParentGone;
        }
        if told(5) {
            let left = cpu - field(&own, "cpu.stat", "usage_usec") / 1000;
            if left < 0 {
                break End::Cpu;
            }
            cpu_timer = Some(sys::timer(left.max(1)));
        }
        if told(4) {
            break End::Wall;
        }
        if told(3) && field(&own, "memory.events", "oom_kill") > 0 {
            break End::Ram;
        }
        if told(2) && field(&own, "pids.events", "max") > 0 {
            break End::Depth;
        }
        if told(0) {
            break End::Ran;
        }
    };
    let breach_at = now();

    // a breach that ended the run by itself is still judged
    if end == End::Ran && ram > 0 && field(&own, "memory.events", "oom_kill") > 0 {
        end = End::Ram;
    }
    if end == End::Ran && pids > 0 && field(&own, "pids.events", "max") > 0 {
        end = End::Depth;
    }
    if end != End::Ran {
        put(&run, "cgroup.kill", "1");
    }
    let code = sys::exit_of(child);
    if end == End::Ran && field(&run, "cgroup.events", "populated") > 0 {
        end = End::Orphan;
        put(&run, "cgroup.kill", "1");
    }
    while field(&run, "cgroup.events", "populated") > 0 {
        let Some(events) = watch(&run, "cgroup.events") else { break };
        if field(&run, "cgroup.events", "populated") > 0 {
            sys::wait_any(&mut [on(Some(events.as_raw_fd()), sys::POLLPRI)], 20);
        }
    }
    let done_at = now();
    let used = field(&own, "cpu.stat", "usage_usec");
    let peak = figure(&own, "memory.peak");
    let deep = figure(&own, "pids.peak");
    let gone = i32::from(fs::remove_dir(&own).is_ok() && fs::remove_dir(&run).is_ok());
    let line = format!("{} cpu_us={used} ram={peak} depth={deep} breach_at={breach_at:.6} done_at={done_at:.6} removed={gone}\n", end.word());
    let _ = words.write_all(line.as_bytes());
    exit(match end {
        End::Ran | End::Orphan => code,
        _ => 124,
    });
}
