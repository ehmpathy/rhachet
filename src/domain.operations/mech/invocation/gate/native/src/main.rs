//! .what = the gate: starts one invocation, watches it by kernel events, and ends it at its budget
//! .why  = it runs in front of every invocation, so it is one small static program that starts at once
//! .note = rust's own start ignores SIGPIPE, and by then no one can tell what the invoker had. so that start is left out, and
//!   each signal stays as it came
#![cfg_attr(not(test), no_main)]
#![cfg_attr(test, allow(dead_code))]

mod admit;
mod args;
mod ask;
mod away;
mod boxes;
mod budgets;
mod cgroup;
mod count;
mod disk;
mod fence;
mod first;
mod hook;
mod inside;
mod invoker;
mod json;
mod life;
mod limits;
mod marker;
mod output;
mod place;
mod procs;
mod ready;
mod reap;
mod record;
mod relay;
mod settle;
mod slices;
mod sources;
mod start;
mod sums;
mod sys;
mod text;
mod watch;
mod width;
mod words;

use std::ffi::OsString;
use std::path::Path;

fn run() -> i32 {
    let args: Vec<OsString> = std::env::args_os().skip(1).collect();
    let (mode, rest) = match args.split_first() {
        Some((mode, rest)) => (mode.to_str().unwrap_or(""), rest),
        None => ("", &args[..]),
    };
    match mode {
        "start" => start::run(args::of_start(rest), rest),
        "join" => start::run(args::of_join(rest), rest),
        "fence" => ask::become_fenced(rest),
        "keep" => output::become_kept(rest),
        "pipes" => pipes(rest),
        "room" => width::room(rest),
        "procs" => procs::procs(rest),
        "reap" => reap::run(rest),
        "limits" => {
            for limit in limits::ALL {
                println!("{}\t{}", limit.name, limit.count);
            }
            0
        }
        _ => {
            words::Words::Stderr.unable(words::Unable::Flags);
            words::CODE_UNABLE
        }
    }
}

/// the pipes of one event, all in one process. one that can't be made, and the dispatcher goes on as on a box with no gate
fn pipes(paths: &[OsString]) -> i32 {
    let made = paths
        .iter()
        .all(|path| sys::pipe_at(Path::new(path)).is_ok());
    if made && !paths.is_empty() {
        0
    } else {
        words::CODE_UNABLE
    }
}

#[cfg(not(test))]
#[no_mangle]
pub extern "C" fn main(_count: i32, _words: *const *const u8) -> i32 {
    std::process::exit(run())
}
