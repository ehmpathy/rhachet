//! .what = each call to the kernel that std has no word for, by a safe function
//! .why  = the one file with `unsafe` in it: each function takes and gives owned or borrowed values, so no
//!   caller can hand the kernel a pointer that is gone

use std::convert::Infallible;
use std::fs::File;
use std::io;
use std::os::fd::{AsRawFd, BorrowedFd, FromRawFd, OwnedFd, RawFd};
use std::os::unix::ffi::OsStrExt;
use std::path::Path;
use std::sync::atomic::AtomicU64;
use std::time::Duration;

/// how a process ended
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Exit {
    Code(i32),
    Signal(i32),
}

impl Exit {
    /// as a shell says it
    pub fn code(self) -> i32 {
        match self {
            Exit::Code(code) => code,
            Exit::Signal(signal) => 128 + signal,
        }
    }
}

fn checked(got: i64) -> io::Result<i64> {
    if got < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(got)
    }
}

fn owned(got: i64) -> io::Result<OwnedFd> {
    let fd = checked(got)? as RawFd;
    // the kernel just gave us this one, so no one else owns it
    Ok(unsafe { OwnedFd::from_raw_fd(fd) })
}

/// a text as the kernel reads one, with a zero at its end
pub type KernelText = Vec<u8>;

/// none where the text has a zero of its own in it, since the kernel would read it as shorter
pub fn kernel_text(text: &[u8]) -> Option<KernelText> {
    if text.contains(&0) {
        return None;
    }
    Some([text, &[0]].concat())
}

fn kernel_path(path: &Path) -> io::Result<KernelText> {
    kernel_text(path.as_os_str().as_bytes()).ok_or_else(|| io::ErrorKind::InvalidInput.into())
}

// ---- who we are ----

/// each name of our env with its value, as a program that we become is to have them
pub fn own_env() -> Vec<KernelText> {
    let mut all = Vec::new();
    for (name, value) in std::env::vars_os() {
        all.extend(kernel_text(
            &[name.as_bytes(), b"=", value.as_bytes()].concat(),
        ));
    }
    all
}

pub fn own_pid() -> i32 {
    unsafe { libc::getpid() }
}

pub fn parent_pid() -> i32 {
    unsafe { libc::getppid() }
}

pub fn user_id() -> u32 {
    unsafe { libc::getuid() }
}

pub fn cores() -> u64 {
    std::thread::available_parallelism().map_or(1, |count| count.get() as u64)
}

/// how the kernel counts when a process began
pub fn ticks_per_second() -> u64 {
    let ticks = unsafe { libc::sysconf(libc::_SC_CLK_TCK) };
    u64::try_from(ticks).unwrap_or(100).max(1)
}

/// how much cpu this process used, in µs. the ram in that same answer is no use: it has the most that whoever started us had, too
pub fn own_cpu_us() -> u64 {
    let mut read: libc::rusage = unsafe { std::mem::zeroed() };
    unsafe { libc::getrusage(libc::RUSAGE_SELF, &mut read) };
    let us = |time: libc::timeval| time.tv_sec as u64 * 1_000_000 + time.tv_usec as u64;
    us(read.ru_utime) + us(read.ru_stime)
}

// ---- clocks ----

fn clock_ns(clock: libc::clockid_t) -> u64 {
    let mut at: libc::timespec = unsafe { std::mem::zeroed() };
    unsafe { libc::clock_gettime(clock, &mut at) };
    at.tv_sec as u64 * 1_000_000_000 + at.tv_nsec as u64
}

/// since boot, with the time the box slept
pub fn since_boot_ns() -> u64 {
    clock_ns(libc::CLOCK_BOOTTIME)
}

/// a clock that stops while the box sleeps: every span of ours is by it
pub fn awake_ns() -> u64 {
    clock_ns(libc::CLOCK_MONOTONIC)
}

/// since 1970
pub fn wall_ns() -> u64 {
    clock_ns(libc::CLOCK_REALTIME)
}

/// a descriptor that is readable once a span is over
pub struct Timer(File);

impl Timer {
    pub fn new() -> io::Result<Timer> {
        let how = libc::TFD_CLOEXEC | libc::TFD_NONBLOCK;
        let fd = owned(i64::from(unsafe {
            libc::timerfd_create(libc::CLOCK_MONOTONIC, how)
        }))?;
        Ok(Timer(File::from(fd)))
    }

    /// due once that span is over; a span of zero is due at once
    pub fn set(&self, span: Duration) {
        let span = span.max(Duration::from_nanos(1));
        self.arm(
            span.as_secs().min(i64::MAX as u64 / 4) as i64,
            i64::from(span.subsec_nanos()),
        );
    }

    pub fn stop(&self) {
        self.arm(0, 0);
    }

    fn arm(&self, tv_sec: i64, tv_nsec: i64) {
        let at = libc::itimerspec {
            it_interval: libc::timespec {
                tv_sec: 0,
                tv_nsec: 0,
            },
            it_value: libc::timespec { tv_sec, tv_nsec },
        };
        unsafe { libc::timerfd_settime(self.0.as_raw_fd(), 0, &at, std::ptr::null_mut()) };
    }
}

impl AsRawFd for Timer {
    fn as_raw_fd(&self) -> RawFd {
        self.0.as_raw_fd()
    }
}

// ---- what to wait on ----

pub const READABLE: i16 = libc::POLLIN;
/// there is room in it for some more
pub const WRITABLE: i16 = libc::POLLOUT;
/// how a file of the kernel's own says that it changed
pub const CHANGED: i16 = libc::POLLPRI;

/// wait till one of these is so, or the span is over; which are, by where each stands. a descriptor of -1 never is
pub fn wait_any(on: &[(RawFd, i16)], span: Option<Duration>) -> Vec<bool> {
    let mut all = Vec::with_capacity(on.len());
    for &(fd, events) in on {
        all.push(libc::pollfd {
            fd,
            events,
            revents: 0,
        });
    }
    let until = span.map_or(u64::MAX, |span| {
        awake_ns().saturating_add(span.as_nanos() as u64)
    });
    loop {
        // round up: a wait that is cut to 0 ms would spin through the last part of one
        let left = match until {
            u64::MAX => -1,
            _ => until
                .saturating_sub(awake_ns())
                .div_ceil(1_000_000)
                .min(i32::MAX as u64) as i32,
        };
        let got = unsafe { libc::poll(all.as_mut_ptr(), all.len() as libc::nfds_t, left) };
        if got >= 0 {
            return all.iter().flat_map(|one| [one.revents != 0]).collect();
        }
        if io::Error::last_os_error().kind() != io::ErrorKind::Interrupted {
            return vec![false; all.len()];
        }
    }
}

// ---- processes ----

/// a descriptor that is readable once that process is over
pub fn pidfd_of(pid: i32) -> io::Result<OwnedFd> {
    owned(unsafe { libc::syscall(libc::SYS_pidfd_open, pid, 0) })
}

/// how a child ended; it waits till it has
pub fn exit_of(pid: i32) -> Exit {
    let mut status = 0;
    while unsafe { libc::waitpid(pid, &mut status, 0) } < 0 {
        if io::Error::last_os_error().kind() != io::ErrorKind::Interrupted {
            return Exit::Code(127);
        }
    }
    if libc::WIFSIGNALED(status) {
        Exit::Signal(libc::WTERMSIG(status))
    } else {
        Exit::Code(libc::WEXITSTATUS(status))
    }
}

pub fn signal_to(pid: i32, signal: i32) {
    unsafe { libc::kill(pid, signal) };
}

/// as `linux/sched.h` has it. libc's own is of 32 bits, where this one bit is cut off, and the kernel then says naught
const CLONE_INTO_CGROUP: u64 = 0x2_0000_0000;

/// a child that begins inside the node `node` is open on. it runs `run`, which becomes a program or ends
pub fn start_in(node: BorrowedFd, run: impl FnOnce() -> Infallible) -> io::Result<(i32, OwnedFd)> {
    let mut pidfd: RawFd = -1;
    let mut how: libc::clone_args = unsafe { std::mem::zeroed() };
    how.flags = CLONE_INTO_CGROUP | (libc::CLONE_PIDFD as u64);
    how.pidfd = std::ptr::addr_of_mut!(pidfd) as u64;
    how.exit_signal = libc::SIGCHLD as u64;
    how.cgroup = node.as_raw_fd() as u64;
    // the gate has one thread, so its child may go on in rust as a fork's may
    let pid = checked(unsafe {
        libc::syscall(
            libc::SYS_clone3,
            std::ptr::addr_of!(how),
            std::mem::size_of::<libc::clone_args>(),
        )
    })?;
    if pid == 0 {
        match run() {}
    }
    Ok((pid as i32, unsafe { OwnedFd::from_raw_fd(pidfd) }))
}

/// a child in the node we are in, with all that we have open. it runs `run`, which becomes a program or ends
pub fn start_here(run: impl FnOnce() -> Infallible) -> io::Result<(i32, OwnedFd)> {
    let pid = checked(i64::from(unsafe { libc::fork() }))? as i32;
    if pid == 0 {
        match run() {}
    }
    Ok((pid, pidfd_of(pid)?))
}

/// a child that goes on in this same program, with none of what we have open but `keep`, and ends with what `run` gives
pub fn fork_keeping(keep: &[RawFd], run: impl FnOnce() -> i32) -> io::Result<i32> {
    let pid = checked(i64::from(unsafe { libc::fork() }))? as i32;
    if pid != 0 {
        return Ok(pid);
    }
    let mut kept: Vec<u32> = keep
        .iter()
        .filter_map(|&fd| u32::try_from(fd).ok())
        .filter(|&fd| fd > 2)
        .collect();
    kept.sort_unstable();
    let mut from = 3u32;
    for fd in kept {
        if fd > from {
            unsafe { libc::syscall(libc::SYS_close_range, from, fd - 1, 0) };
        }
        from = fd + 1;
    }
    unsafe { libc::syscall(libc::SYS_close_range, from, u32::MAX, 0) };
    end_now(run())
}

/// end, with no word to what is still open
pub fn end_now(code: i32) -> ! {
    unsafe { libc::_exit(code) }
}

/// this program's place is taken by another: the command, by PATH, with this env. it comes back only where that can't be
pub fn become_program(command: &[KernelText], env: &[KernelText]) -> io::Error {
    let pointers = |texts: &[KernelText]| {
        let mut all: Vec<*const libc::c_char> = Vec::with_capacity(texts.len() + 1);
        for text in texts {
            all.push(text.as_ptr().cast());
        }
        all.push(std::ptr::null());
        all
    };
    let whole = |texts: &[KernelText]| texts.iter().all(|text| text.last() == Some(&0));
    if command.is_empty() || !whole(command) || !whole(env) {
        return io::ErrorKind::InvalidInput.into();
    }
    let (args, env) = (pointers(command), pointers(env));
    unsafe { libc::execvpe(args[0], args.as_ptr(), env.as_ptr()) };
    io::Error::last_os_error()
}

/// ask to be ended as our parent goes; false where it went already
pub fn end_with_parent(parent: i32) -> bool {
    unsafe { libc::prctl(libc::PR_SET_PDEATHSIG, libc::SIGKILL) };
    parent_pid() == parent
}

/// from here on no terminal is ours, so no key pressed there reaches us
pub fn leave_terminal() {
    unsafe { libc::setsid() };
}

// ---- signals ----

fn set_of(signals: &[i32]) -> libc::sigset_t {
    let mut set: libc::sigset_t = unsafe { std::mem::zeroed() };
    unsafe { libc::sigemptyset(&mut set) };
    for &signal in signals {
        unsafe { libc::sigaddset(&mut set, signal) };
    }
    set
}

/// from here on these signals wait to be read, and end no one
pub fn signals_as_file(signals: &[i32]) -> io::Result<File> {
    let set = set_of(signals);
    unsafe { libc::sigprocmask(libc::SIG_BLOCK, &set, std::ptr::null_mut()) };
    let how = libc::SFD_CLOEXEC | libc::SFD_NONBLOCK;
    Ok(File::from(owned(i64::from(unsafe {
        libc::signalfd(-1, &set, how)
    }))?))
}

/// a signal that came, and who sent it
#[derive(Clone, Copy, Debug)]
pub struct SignalCame {
    pub signal: i32,
    pub sender: SignalSender,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SignalSender {
    /// it told the whole group in front of it, so the invocation has it too
    Terminal,
    Process,
}

pub fn next_signal(from: &File) -> Option<SignalCame> {
    let mut read: libc::signalfd_siginfo = unsafe { std::mem::zeroed() };
    let size = std::mem::size_of::<libc::signalfd_siginfo>();
    let got = unsafe { libc::read(from.as_raw_fd(), std::ptr::addr_of_mut!(read).cast(), size) };
    let sender = if read.ssi_code == libc::SI_KERNEL {
        SignalSender::Terminal
    } else {
        SignalSender::Process
    };
    (got == size as isize).then_some(SignalCame {
        signal: read.ssi_signo as i32,
        sender,
    })
}

/// did one come that ends whoever hears it? each that came is read, and those that only stop a clock end no one
pub fn heard_an_end(from: &File) -> bool {
    let mut heard = false;
    while let Some(came) = next_signal(from) {
        heard |= matches!(came.signal, libc::SIGINT | libc::SIGTERM | libc::SIGHUP);
    }
    heard
}

/// block none, so a program that starts here hears each as it would have
pub fn unblock_all() {
    let none = set_of(&[]);
    unsafe { libc::sigprocmask(libc::SIG_SETMASK, &none, std::ptr::null_mut()) };
}

pub fn ignore(signal: i32) {
    unsafe { libc::signal(signal, libc::SIG_IGN) };
}

pub fn heed(signal: i32) {
    unsafe { libc::signal(signal, libc::SIG_DFL) };
}

// ---- files ----

/// a file with no name yet, in that dir
pub fn file_unnamed_in(dir: &Path) -> io::Result<File> {
    let dir = kernel_path(dir)?;
    let how = libc::O_TMPFILE | libc::O_RDWR | libc::O_CLOEXEC | libc::O_APPEND;
    Ok(File::from(owned(i64::from(unsafe {
        libc::open(dir.as_ptr().cast(), how, 0o600)
    }))?))
}

/// give it one; an error where that name is taken
pub fn name_file(file: &File, path: &Path) -> io::Result<()> {
    let from = kernel_path(Path::new(&format!("/proc/self/fd/{}", file.as_raw_fd())))?;
    let into = kernel_path(path)?;
    checked(i64::from(unsafe {
        libc::linkat(
            libc::AT_FDCWD,
            from.as_ptr().cast(),
            libc::AT_FDCWD,
            into.as_ptr().cast(),
            libc::AT_SYMLINK_FOLLOW,
        )
    }))?;
    Ok(())
}

/// a pipe that has a name
pub fn pipe_at(path: &Path) -> io::Result<()> {
    let path = kernel_path(path)?;
    checked(i64::from(unsafe {
        libc::mkfifo(path.as_ptr().cast(), 0o600)
    }))?;
    Ok(())
}

/// the two ends of a pipe: what is written to the second is read from the first
pub fn pipe() -> io::Result<(OwnedFd, OwnedFd)> {
    let mut ends = [0; 2];
    checked(i64::from(unsafe {
        libc::pipe2(ends.as_mut_ptr(), libc::O_CLOEXEC)
    }))?;
    Ok(unsafe { (OwnedFd::from_raw_fd(ends[0]), OwnedFd::from_raw_fd(ends[1])) })
}

/// a read of it gives what is there, and never waits
pub fn never_wait_on(fd: &impl AsRawFd) {
    unsafe {
        let how = libc::fcntl(fd.as_raw_fd(), libc::F_GETFL);
        libc::fcntl(fd.as_raw_fd(), libc::F_SETFL, how | libc::O_NONBLOCK);
    }
}

/// each read and write of our three streams waits its turn, as a program that begins takes for granted
pub fn wait_on_streams() {
    for fd in 0..3 {
        unsafe {
            let how = libc::fcntl(fd, libc::F_GETFL);
            if how != -1 && how & libc::O_NONBLOCK != 0 {
                libc::fcntl(fd, libc::F_SETFL, how & !libc::O_NONBLOCK);
            }
        }
    }
}

/// a descriptor that whoever started us named by its number. no program we start has it
pub fn adopt(fd: RawFd) -> io::Result<File> {
    checked(i64::from(unsafe {
        libc::fcntl(fd, libc::F_SETFD, libc::FD_CLOEXEC)
    }))?;
    Ok(unsafe { File::from_raw_fd(fd) })
}

/// what `from` is open on is open at `at` too, and stays so in a program that starts here
pub fn put_at(from: &impl AsRawFd, at: RawFd) {
    unsafe {
        if from.as_raw_fd() == at {
            libc::fcntl(at, libc::F_SETFD, 0);
        } else {
            libc::dup2(from.as_raw_fd(), at);
        }
    }
}

// ---- locks ----

/// the lock of a whole file, by whoever has it open. it is gone once each copy of that descriptor is
pub fn try_lock(file: &impl AsRawFd) -> bool {
    unsafe { libc::flock(file.as_raw_fd(), libc::LOCK_EX | libc::LOCK_NB) == 0 }
}

pub fn wait_lock(file: &impl AsRawFd) -> bool {
    unsafe { libc::flock(file.as_raw_fd(), libc::LOCK_EX) == 0 }
}

fn place_lock(kind: i32) -> libc::flock {
    let mut lock: libc::flock = unsafe { std::mem::zeroed() };
    lock.l_type = kind as libc::c_short;
    lock.l_whence = libc::SEEK_SET as libc::c_short;
    lock
}

/// the lock of a place in a width: as the one above, but it can be looked at with no try
pub fn try_place(file: &impl AsRawFd) -> bool {
    unsafe {
        libc::fcntl(
            file.as_raw_fd(),
            libc::F_OFD_SETLK,
            &place_lock(libc::F_WRLCK),
        ) == 0
    }
}

pub fn wait_place(file: &impl AsRawFd) -> bool {
    unsafe {
        libc::fcntl(
            file.as_raw_fd(),
            libc::F_OFD_SETLKW,
            &place_lock(libc::F_WRLCK),
        ) == 0
    }
}

/// has someone else that place? no peer is disturbed by this look
pub fn is_place_taken(file: &impl AsRawFd) -> bool {
    let mut lock = place_lock(libc::F_WRLCK);
    unsafe { libc::fcntl(file.as_raw_fd(), libc::F_OFD_GETLK, &mut lock) };
    lock.l_type != libc::F_UNLCK as libc::c_short
}

// ---- figures that many gates share ----

/// every gate sees each change in the same order
const IN_ONE_ORDER: std::sync::atomic::Ordering = std::sync::atomic::Ordering::SeqCst;

/// whole numbers at the head of a file, in the memory of each gate that has it open. each is read and written in one step
pub struct Shared {
    at: *const AtomicU64,
    count: usize,
}

impl Shared {
    /// the file has room for that many already, and never loses any
    pub fn of(file: &File, count: usize) -> io::Result<Shared> {
        if file.metadata()?.len() < (count * 8) as u64 {
            return Err(io::ErrorKind::UnexpectedEof.into());
        }
        let at = unsafe {
            libc::mmap(
                std::ptr::null_mut(),
                count * 8,
                libc::PROT_READ | libc::PROT_WRITE,
                libc::MAP_SHARED,
                file.as_raw_fd(),
                0,
            )
        };
        if at == libc::MAP_FAILED {
            return Err(io::Error::last_os_error());
        }
        Ok(Shared {
            at: at.cast(),
            count,
        })
    }

    fn figure(&self, place: usize) -> &AtomicU64 {
        assert!(place < self.count);
        // it begins at a page, so each number stands where one of 64 bits has to
        unsafe { &*self.at.add(place) }
    }

    pub fn read(&self, place: usize) -> u64 {
        self.figure(place).load(IN_ONE_ORDER)
    }

    pub fn put(&self, place: usize, value: u64) {
        self.figure(place).swap(value, IN_ONE_ORDER);
    }

    /// more by that much, or less by one that wraps
    pub fn add(&self, place: usize, more: u64) {
        self.figure(place).fetch_add(more, IN_ONE_ORDER);
    }

    /// what it is next, by what it is: asked again where a peer was in between. false where that says none
    pub fn change(&self, place: usize, mut next: impl FnMut(u64) -> Option<u64>) -> bool {
        let figure = self.figure(place);
        let mut now = figure.load(IN_ONE_ORDER);
        while let Some(after) = next(now) {
            match figure.compare_exchange_weak(now, after, IN_ONE_ORDER, IN_ONE_ORDER) {
                Ok(_) => return true,
                Err(other) => now = other,
            }
        }
        false
    }
}

impl Drop for Shared {
    fn drop(&mut self) {
        unsafe { libc::munmap(self.at.cast_mut().cast(), self.count * 8) };
    }
}

// ---- a fence around what a process may write ----

/// what may be done below a path that is let through
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MayWrite {
    /// all there is: files made, written, moved, and taken away
    Dir,
    /// what is there already is written, and naught else
    File,
}

// as `linux/landlock.h` has them, since libc has none: to write, and to cut short
const FENCE_FILE: u64 = 1 << 1 | 1 << 14;
/// and bits 4 to 13: to remove a dir or a file, to make one of each kind, and to move one from dir to dir
const FENCE_DIR: u64 = FENCE_FILE | 0x3FF0;

/// from here on this process, and each it starts, writes below these alone. what it has open already stays as it was.
/// an error where this kernel can't, or lets a file be cut short past the fence
pub fn fence_in(open_to: &[(BorrowedFd, MayWrite)]) -> io::Result<()> {
    let version = checked(unsafe {
        libc::syscall(
            libc::SYS_landlock_create_ruleset,
            std::ptr::null::<u64>(),
            0usize,
            1u32,
        )
    })?;
    if version < 3 {
        return Err(io::ErrorKind::Unsupported.into());
    }
    let handled = FENCE_DIR;
    let rules = owned(unsafe {
        libc::syscall(
            libc::SYS_landlock_create_ruleset,
            std::ptr::addr_of!(handled),
            8usize,
            0u32,
        )
    })?;
    #[repr(C, packed)]
    struct Rule {
        allowed: u64,
        below: i32,
    }
    for (at, may) in open_to {
        let is_dir = std::fs::metadata(format!("/proc/self/fd/{}", at.as_raw_fd()))?.is_dir();
        let rule = Rule {
            allowed: match may {
                MayWrite::Dir if is_dir => FENCE_DIR,
                _ => FENCE_FILE,
            },
            below: at.as_raw_fd(),
        };
        checked(unsafe {
            libc::syscall(
                libc::SYS_landlock_add_rule,
                rules.as_raw_fd(),
                1i32,
                std::ptr::addr_of!(rule),
                0u32,
            )
        })?;
    }
    no_new_rights()?;
    checked(unsafe { libc::syscall(libc::SYS_landlock_restrict_self, rules.as_raw_fd(), 0u32) })?;
    Ok(())
}

/// the kernel lets no one without root narrow what a program may do, where that program could win rights by `sudo`
fn no_new_rights() -> io::Result<()> {
    checked(i64::from(unsafe {
        libc::prctl(libc::PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0)
    }))?;
    Ok(())
}

// ---- each write, asked of us before it lands ----

#[cfg(target_arch = "x86_64")]
const OWN_ARCH: u32 = 0xC000_003E;
#[cfg(target_arch = "aarch64")]
const OWN_ARCH: u32 = 0xC000_00B7;
/// the calls of x32, which are this arch's own with one bit more
const OTHER_CALLS: u32 = 0x4000_0000;

/// each call by which a file may gain a byte
const WRITES: [libc::c_long; 11] = [
    libc::SYS_write,
    libc::SYS_pwrite64,
    libc::SYS_writev,
    libc::SYS_pwritev,
    libc::SYS_pwritev2,
    libc::SYS_ftruncate,
    libc::SYS_truncate,
    libc::SYS_fallocate,
    libc::SYS_sendfile,
    libc::SYS_copy_file_range,
    libc::SYS_splice,
];
/// two ways to write with no such call. each program that has one goes on by the calls above where it isn't there
const WRITES_UNSEEN: [libc::c_long; 2] = [libc::SYS_io_uring_setup, libc::SYS_io_setup];
/// a copy that shares its blocks: `cp` goes on by a plain one where it isn't there
const CLONES_OF_FILE: [u32; 2] = [0x4004_9409, 0x4020_940D];

/// from here on each write of this process, and of each it starts, waits till whoever reads what comes back lets it go on.
/// once no one has that open, each fails
pub fn ask_of_each_write() -> io::Result<OwnedFd> {
    let load = |at: u32| step(libc::BPF_LD | libc::BPF_W | libc::BPF_ABS, at, 0, 0);
    let end = |with: u32| step(libc::BPF_RET | libc::BPF_K, with, 0, 0);
    let unless = |value: u32| step(libc::BPF_JMP | libc::BPF_JEQ | libc::BPF_K, value, 0, 1);
    let fail = |error: i32| libc::SECCOMP_RET_ERRNO | error as u32;

    // where each is in what the kernel shows us of a call: its number, its arch, and the low half of its second word
    let (number, arch, second) = (0, 4, 24);
    let mut steps = vec![
        load(arch),
        step(libc::BPF_JMP | libc::BPF_JEQ | libc::BPF_K, OWN_ARCH, 1, 0),
        end(fail(libc::ENOSYS)),
        load(number),
        step(
            libc::BPF_JMP | libc::BPF_JGE | libc::BPF_K,
            OTHER_CALLS,
            0,
            1,
        ),
        end(fail(libc::ENOSYS)),
    ];
    for call in WRITES {
        steps.extend([unless(call as u32), end(libc::SECCOMP_RET_USER_NOTIF)]);
    }
    for call in WRITES_UNSEEN {
        steps.extend([unless(call as u32), end(fail(libc::ENOSYS))]);
    }
    steps.extend([
        step(
            libc::BPF_JMP | libc::BPF_JEQ | libc::BPF_K,
            libc::SYS_ioctl as u32,
            1,
            0,
        ),
        end(libc::SECCOMP_RET_ALLOW),
        load(second),
    ]);
    for kind in CLONES_OF_FILE {
        steps.extend([unless(kind), end(fail(libc::EOPNOTSUPP))]);
    }
    steps.push(end(libc::SECCOMP_RET_ALLOW));

    no_new_rights()?;
    let program = libc::sock_fprog {
        len: steps.len() as libc::c_ushort,
        filter: steps.as_mut_ptr(),
    };
    // to be told of each, and, once we have read one, that only its end may cut it short: a signal would have it asked twice
    let how: libc::c_ulong = (1 << 3) | (1 << 5);
    owned(unsafe {
        libc::syscall(
            libc::SYS_seccomp,
            libc::SECCOMP_SET_MODE_FILTER,
            how,
            std::ptr::addr_of!(program),
        )
    })
}

fn step(code: u32, k: u32, jt: u8, jf: u8) -> libc::sock_filter {
    libc::sock_filter {
        code: code as u16,
        jt,
        jf,
        k,
    }
}

/// whoever writes is waked on the core that answers, so no idle one is roused per write. an older kernel takes no such wish
pub fn answer_on_its_core(asks: &OwnedFd) {
    let wish: u64 = 1;
    unsafe { libc::ioctl(asks.as_raw_fd(), 0x4008_2104, wish) };
}

/// one write that waits on us
#[derive(Clone, Copy, Debug)]
pub struct WriteAsked {
    id: u64,
    /// the very thread
    pub pid: i32,
    pub call: libc::c_long,
    pub words: [u64; 6],
}

#[cfg(test)]
impl WriteAsked {
    /// one of this very process, that no kernel asked
    pub fn of_own(call: libc::c_long, words: [u64; 6]) -> WriteAsked {
        WriteAsked {
            id: 0,
            pid: own_pid(),
            call,
            words,
        }
    }
}

#[repr(C)]
#[derive(Default)]
struct Asked {
    id: u64,
    pid: u32,
    flags: u32,
    number: i32,
    arch: u32,
    from: u64,
    words: [u64; 6],
}

#[repr(C)]
struct Answered {
    id: u64,
    value: i64,
    error: i32,
    flags: u32,
}

/// what there is to do on a descriptor right now
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Due {
    Read,
    Naught,
    /// no one is at its other end any more
    Gone,
}

pub fn due_on(fd: &impl AsRawFd) -> Due {
    let mut one = libc::pollfd {
        fd: fd.as_raw_fd(),
        events: libc::POLLIN,
        revents: 0,
    };
    unsafe { libc::poll(&mut one, 1, 0) };
    if one.revents & libc::POLLIN != 0 {
        return Due::Read;
    }
    if one.revents != 0 {
        return Due::Gone;
    }
    Due::Naught
}

/// the next one, where `due_on` says there is one. none where whoever asked was ended meanwhile
pub fn next_write(asks: &OwnedFd) -> Option<WriteAsked> {
    let mut asked = Asked::default();
    let got = unsafe { libc::ioctl(asks.as_raw_fd(), 0xC050_2100, std::ptr::addr_of_mut!(asked)) };
    (got == 0).then_some(WriteAsked {
        id: asked.id,
        pid: asked.pid as i32,
        call: libc::c_long::from(asked.number),
        words: asked.words,
    })
}

/// let it go on, or have it fail as on a disk with no room
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum WriteAnswer {
    GoOn,
    NoRoom,
}

pub fn answer(asks: &OwnedFd, asked: &WriteAsked, answer: WriteAnswer) {
    let (error, flags) = match answer {
        WriteAnswer::GoOn => (0, 1),
        WriteAnswer::NoRoom => (-libc::ENOSPC, 0),
    };
    let answered = Answered {
        id: asked.id,
        value: 0,
        error,
        flags,
    };
    unsafe { libc::ioctl(asks.as_raw_fd(), 0xC018_2101, std::ptr::addr_of!(answered)) };
}

/// numbers of 64 bits in the memory of a process; none where it isn't ours to read
pub fn numbers_at(pid: i32, at: u64, count: usize) -> Option<Vec<u64>> {
    let mut numbers = vec![0u64; count];
    let size = count * 8;
    let ours = libc::iovec {
        iov_base: numbers.as_mut_ptr().cast(),
        iov_len: size,
    };
    let theirs = libc::iovec {
        iov_base: at as *mut libc::c_void,
        iov_len: size,
    };
    let got = unsafe { libc::process_vm_readv(pid, &ours, 1, &theirs, 1, 0) };
    (got == size as isize).then_some(numbers)
}

/// a file that is in ram alone, and in no dir
pub fn file_in_ram() -> io::Result<File> {
    Ok(File::from(owned(i64::from(unsafe {
        libc::memfd_create(c"mech".as_ptr(), libc::MFD_CLOEXEC)
    }))?))
}

// ---- a socket of whole messages ----

fn socket_new() -> io::Result<OwnedFd> {
    let how = libc::SOCK_SEQPACKET | libc::SOCK_CLOEXEC;
    owned(i64::from(unsafe { libc::socket(libc::AF_UNIX, how, 0) }))
}

/// two that are each other's other end
pub fn socket_pair() -> io::Result<(OwnedFd, OwnedFd)> {
    let mut ends = [0; 2];
    let how = libc::SOCK_SEQPACKET | libc::SOCK_CLOEXEC;
    checked(i64::from(unsafe {
        libc::socketpair(libc::AF_UNIX, how, 0, ends.as_mut_ptr())
    }))?;
    Ok(unsafe { (OwnedFd::from_raw_fd(ends[0]), OwnedFd::from_raw_fd(ends[1])) })
}

/// the kernel takes a name of some hundred bytes at most, and a dir may be deeper than that. so it is named by its open dir
fn with_address<T>(
    path: &Path,
    run: impl FnOnce(*const libc::sockaddr, libc::socklen_t) -> T,
) -> io::Result<T> {
    let (Some(dir), Some(name)) = (path.parent(), path.file_name()) else {
        return Err(io::ErrorKind::InvalidInput.into());
    };
    let dir = kernel_path(dir)?;
    let dir = owned(i64::from(unsafe {
        libc::open(dir.as_ptr().cast(), libc::O_PATH | libc::O_CLOEXEC)
    }))?;
    let short = Path::new(&format!("/proc/self/fd/{}", dir.as_raw_fd())).join(name);
    let short = kernel_path(&short)?;
    let mut address: libc::sockaddr_un = unsafe { std::mem::zeroed() };
    address.sun_family = libc::AF_UNIX as libc::sa_family_t;
    if short.len() > address.sun_path.len() {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    for (into, byte) in address.sun_path.iter_mut().zip(&short) {
        *into = *byte as libc::c_char;
    }
    let size = std::mem::size_of::<libc::sockaddr_un>() as libc::socklen_t;
    Ok(run(std::ptr::addr_of!(address).cast(), size))
}

/// a socket at that path, which others connect to
pub fn listen_at(path: &Path) -> io::Result<OwnedFd> {
    let socket = socket_new()?;
    let fd = socket.as_raw_fd();
    checked(i64::from(with_address(path, |at, size| unsafe {
        libc::bind(fd, at, size)
    })?))?;
    checked(i64::from(unsafe { libc::listen(fd, 128) }))?;
    Ok(socket)
}

/// one that no one is at the other end of yet. whoever connects it is who the kernel names there, whoever has it later
pub fn socket_unconnected() -> io::Result<OwnedFd> {
    socket_new()
}

pub fn connect(socket: &impl AsRawFd, path: &Path) -> io::Result<()> {
    let fd = socket.as_raw_fd();
    checked(i64::from(with_address(path, |at, size| unsafe {
        libc::connect(fd, at, size)
    })?))?;
    Ok(())
}

pub fn accept(listener: &OwnedFd) -> io::Result<OwnedFd> {
    owned(i64::from(unsafe {
        libc::accept4(
            listener.as_raw_fd(),
            std::ptr::null_mut(),
            std::ptr::null_mut(),
            libc::SOCK_CLOEXEC,
        )
    }))
}

/// the process that connected it, as the kernel has it
pub fn peer_of(socket: &impl AsRawFd) -> Option<i32> {
    let mut who: libc::ucred = unsafe { std::mem::zeroed() };
    let mut size = std::mem::size_of::<libc::ucred>() as libc::socklen_t;
    let got = unsafe {
        libc::getsockopt(
            socket.as_raw_fd(),
            libc::SOL_SOCKET,
            libc::SO_PEERCRED,
            std::ptr::addr_of_mut!(who).cast(),
            &mut size,
        )
    };
    (got == 0 && who.pid > 0).then_some(who.pid)
}

/// one message, whole
pub fn send(socket: &impl AsRawFd, bytes: &[u8]) -> io::Result<()> {
    checked(unsafe {
        libc::send(
            socket.as_raw_fd(),
            bytes.as_ptr().cast(),
            bytes.len(),
            libc::MSG_NOSIGNAL,
        )
    } as i64)?;
    Ok(())
}

/// the most that one message may have
pub const MESSAGE_MOST: usize = 128 * 1024;

/// the next one; it waits till one comes. none once the other end is gone, or where it was too long to be whole
pub fn receive(socket: &impl AsRawFd) -> Option<Vec<u8>> {
    let mut bytes = vec![0u8; MESSAGE_MOST];
    let got = unsafe {
        libc::recv(
            socket.as_raw_fd(),
            bytes.as_mut_ptr().cast(),
            bytes.len(),
            libc::MSG_TRUNC,
        )
    };
    let size = usize::try_from(got).ok().filter(|size| *size > 0)?;
    if size > bytes.len() {
        return None;
    }
    bytes.truncate(size);
    Some(bytes)
}

// ---- a descriptor, from one process to another ----

/// room for one, as the kernel wants it: a head, then the number
const ONE_HANDED: usize = unsafe { libc::CMSG_SPACE(4) } as usize;

fn with_one_handed<T>(
    run: impl FnOnce(&mut libc::msghdr) -> T,
    handed: &mut [u64; ONE_HANDED.div_ceil(8)],
) -> T {
    let mut byte = 0u8;
    let mut part = libc::iovec {
        iov_base: std::ptr::addr_of_mut!(byte).cast(),
        iov_len: 1,
    };
    let mut message: libc::msghdr = unsafe { std::mem::zeroed() };
    message.msg_iov = &mut part;
    message.msg_iovlen = 1;
    message.msg_control = handed.as_mut_ptr().cast();
    message.msg_controllen = ONE_HANDED as _;
    run(&mut message)
}

pub fn hand_over(socket: &impl AsRawFd, given: &impl AsRawFd) -> io::Result<()> {
    let send = |message: &mut libc::msghdr| unsafe {
        let head = libc::CMSG_FIRSTHDR(message);
        (*head).cmsg_level = libc::SOL_SOCKET;
        (*head).cmsg_type = libc::SCM_RIGHTS;
        (*head).cmsg_len = libc::CMSG_LEN(4) as _;
        libc::CMSG_DATA(head)
            .cast::<i32>()
            .write_unaligned(given.as_raw_fd());
        libc::sendmsg(socket.as_raw_fd(), message, libc::MSG_NOSIGNAL)
    };
    checked(with_one_handed(send, &mut [0; ONE_HANDED.div_ceil(8)]) as i64)?;
    Ok(())
}

/// it waits till one comes; none where the other end closed with no word
pub fn take_handed(socket: &impl AsRawFd) -> Option<OwnedFd> {
    let take = |message: &mut libc::msghdr| unsafe {
        if libc::recvmsg(socket.as_raw_fd(), message, libc::MSG_CMSG_CLOEXEC) <= 0 {
            return None;
        }
        let head = libc::CMSG_FIRSTHDR(message);
        if head.is_null() || (*head).cmsg_type != libc::SCM_RIGHTS {
            return None;
        }
        let fd = libc::CMSG_DATA(head).cast::<i32>().read_unaligned();
        Some(OwnedFd::from_raw_fd(fd))
    };
    with_one_handed(take, &mut [0; ONE_HANDED.div_ceil(8)])
}
