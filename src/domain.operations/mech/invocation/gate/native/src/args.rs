//! .what = the gate's own command line, read whole before aught begins
//! .why  = which flags fit is said once, by the kind of trigg: `MECH_GATE_FLAGS`. a flag that isn't known, or isn't that
//!   kind's, and the gate starts naught: the invoker goes on as on a box with no gate
#![forbid(unsafe_code)]

use std::collections::BTreeMap;
use std::ffi::OsString;
use std::os::fd::RawFd;
use std::os::unix::ffi::{OsStrExt, OsStringExt};
use std::path::PathBuf;
use std::time::Duration;

use crate::sys::{kernel_text, KernelText};
use crate::text::{role_address, Mech, TriggKind};

/// where the gate's words go
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum WordsTo {
    /// its own stderr, in pieces: `execMechInvocation` reads that
    Stderr,
    /// a pipe for a person's words, and one for the invoker's: the dispatcher reads those
    Pipes { say: RawFd, verdict: RawFd },
    /// the socket of a call from inside a disk fence: `inside.rs` is at its other end
    Socket(RawFd),
}

/// may a key that this invocation breaks strike its skill?
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Strikes {
    Yes,
    No,
}

/// a hook that can deny a tool call is a guard, and one is taken for a guard till it is said to be plain
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum HookKind {
    Guard,
    Plain,
}

/// what one invocation is of: all that every mode says of it
#[derive(Clone, Debug)]
pub struct Ask {
    pub tree: PathBuf,
    pub mech: Mech,
    pub trigg: String,
    pub kind: TriggKind,
    pub invoke: String,
    /// the role that wrote this trigg, as the flat file says a role
    pub role: Option<String>,
    pub trigg8: Option<String>,
    pub words: WordsTo,
    pub clone: Option<String>,
    pub strikes: Strikes,
    pub hook: HookKind,
    pub timeout: Option<Duration>,
    pub within: Option<Duration>,
    /// the private dir of a hook that is a plain command
    pub shell: Option<PathBuf>,
    /// the same dir, for an `rhx` inside such a hook
    pub under: Option<PathBuf>,
}

/// how to have at the invocation's process
#[derive(Clone, Debug)]
pub enum How {
    /// a program of ours to start
    Start(Vec<KernelText>),
    /// a process that sleeps till `go` is written into this pipe
    Join { pid: i32, go: PathBuf },
    /// the process that connected that socket, which sleeps till its own parent hears `began`
    Over(RawFd),
}

const ANY: [&str; 9] = [
    "tree", "skill", "trigg", "invoke", "role", "clone", "words", "say", "verdict",
];

/// the flags beside those that any may have
fn flags_of(kind: TriggKind) -> &'static [&'static str] {
    match kind {
        TriggKind::Call => &[],
        TriggKind::Cron => &["trigg8"],
        TriggKind::Sock => &["trigg8", "strikes"],
        TriggKind::Hook => &["plain", "timeout", "within", "shell", "under"],
    }
}

/// a flag that is there or not: each other has a value after it
const ALONE: [&str; 2] = ["words", "plain"];

/// each flag once, and what stands after a lone `--`; none where a word there is no flag
pub fn flags_and_rest(args: &[OsString]) -> Option<(BTreeMap<String, OsString>, Vec<OsString>)> {
    let mut flags = BTreeMap::new();
    let mut words = args.iter();
    while let Some(word) = words.next() {
        let name = word.to_str()?.strip_prefix("--")?;
        if name.is_empty() {
            return Some((flags, words.cloned().collect()));
        }
        let value = if ALONE.contains(&name) {
            OsString::new()
        } else {
            words.next()?.clone()
        };
        if flags.insert(name.to_string(), value).is_some() {
            return None;
        }
    }
    Some((flags, Vec::new()))
}

/// an invocation to start
pub fn of_start(args: &[OsString]) -> Option<(Ask, How)> {
    let (flags, rest) = flags_and_rest(args)?;
    let ask = ask_of(flags)?;
    let mut command = Vec::with_capacity(rest.len());
    for word in rest {
        command.push(kernel_text(word.as_bytes())?);
    }
    (!command.is_empty()).then_some((ask, How::Start(command)))
}

/// a process that is there already
pub fn of_join(args: &[OsString]) -> Option<(Ask, How)> {
    let (mut flags, rest) = flags_and_rest(args)?;
    if let Some(over) = flags.remove("over") {
        let over = number(over)? as RawFd;
        if !rest.is_empty()
            || ["words", "say", "verdict"]
                .iter()
                .any(|name| flags.contains_key(*name))
        {
            return None;
        }
        flags.insert("words".to_string(), OsString::new());
        let mut ask = ask_of(flags)?;
        ask.words = WordsTo::Socket(over);
        return Some((ask, How::Over(over)));
    }
    let pid = number(flags.remove("pid")?)?;
    let go = PathBuf::from(flags.remove("go")?);
    let ask = ask_of(flags)?;
    (rest.is_empty() && pid > 1).then_some((
        ask,
        How::Join {
            pid: i32::try_from(pid).ok()?,
            go,
        },
    ))
}

/// whose room is asked for: a skill on a trigg, and the role that declared it. no call is told, since a width goes by none
pub fn of_room(args: &[OsString]) -> Option<Ask> {
    let (mut flags, rest) = flags_and_rest(args)?;
    let fits = flags.len() == 4
        && ["tree", "skill", "trigg", "role"]
            .iter()
            .all(|name| flags.contains_key(*name));
    flags.insert("invoke".to_string(), OsString::from("-"));
    flags.insert("words".to_string(), OsString::new());
    if fits && rest.is_empty() {
        ask_of(flags)
    } else {
        None
    }
}

fn ask_of(mut flags: BTreeMap<String, OsString>) -> Option<Ask> {
    let trigg = flags.remove("trigg")?.into_string().ok()?;
    let kind = TriggKind::of(&trigg)?;
    let may_have =
        |name: &String| ANY.contains(&name.as_str()) || flags_of(kind).contains(&name.as_str());
    if !flags.keys().all(may_have) {
        return None;
    }
    let mut take = |name: &str| flags.remove(name);
    let words = match (take("words"), take("say"), take("verdict")) {
        (Some(_), None, None) => WordsTo::Stderr,
        (None, Some(say), Some(verdict)) => WordsTo::Pipes {
            say: number(say)? as RawFd,
            verdict: number(verdict)? as RawFd,
        },
        _ => return None,
    };
    let role = match take("role") {
        None => None,
        Some(role) => {
            let role = role.into_string().ok()?;
            let (repo, slug) = role.split_once('/')?;
            Some(role_address(repo, slug))
        }
    };
    let strikes = match take("strikes") {
        None => Strikes::Yes,
        Some(word) if word == "no" => Strikes::No,
        Some(_) => return None,
    };
    let span = |value: Option<OsString>| match value {
        None => Some(None),
        Some(value) => {
            let seconds: f64 = value.to_str()?.parse().ok()?;
            Some(Some(Duration::try_from_secs_f64(seconds).ok()?))
        }
    };
    let ask = Ask {
        tree: PathBuf::from(take("tree")?),
        mech: Mech::of(take("skill")?.to_str()?)?,
        invoke: String::from_utf8_lossy(&take("invoke")?.into_vec()).into_owned(),
        role,
        trigg8: text(take("trigg8"))?,
        words,
        clone: text(take("clone"))?,
        strikes,
        hook: if take("plain").is_some() {
            HookKind::Plain
        } else {
            HookKind::Guard
        },
        timeout: span(take("timeout"))?,
        within: span(take("within"))?,
        shell: take("shell").and_then(some_path),
        under: take("under").and_then(some_path),
        trigg,
        kind,
    };
    (ask.shell.is_none() || ask.under.is_none()).then_some(ask)
}

fn some_path(value: OsString) -> Option<PathBuf> {
    (!value.is_empty()).then(|| PathBuf::from(value))
}

/// none within, where none was given; none at all, where it is no text
fn text(value: Option<OsString>) -> Option<Option<String>> {
    match value {
        None => Some(None),
        Some(value) => value
            .into_string()
            .ok()
            .and_then(|text| (!text.is_empty()).then_some(Some(text))),
    }
}

fn number(value: OsString) -> Option<u32> {
    value.to_str()?.parse().ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn words(line: &str) -> Vec<OsString> {
        line.split(' ')
            .flat_map(|word| [OsString::from(word)])
            .collect()
    }

    const CALL: &str =
        "--tree /t --skill skill://repo=a/role=b/skill=c --trigg call --invoke - --words";

    #[test]
    fn a_call() {
        let (ask, how) = of_start(&words(&format!("{CALL} -- echo --words hi"))).expect("a call");
        assert_eq!(
            (ask.kind, ask.words, ask.strikes),
            (TriggKind::Call, WordsTo::Stderr, Strikes::Yes)
        );
        assert!(matches!(how, How::Start(command) if command.len() == 3));
    }

    #[test]
    fn what_starts_naught() {
        for bad in [
            CALL.to_string(),
            format!("{CALL} --"),
            format!("{CALL} --words -- echo"),
            format!("{CALL} --say 3 --verdict 4 -- echo"),
            format!("{CALL} --colour red -- echo"),
            "--tree /t --skill skill://repo=a/role=b/skill=c --invoke - --words -- echo"
                .to_string(),
        ] {
            assert!(of_start(&words(&bad)).is_none(), "of {bad}");
        }
    }

    #[test]
    fn a_call_over_a_socket() {
        let of = |line: &str| of_join(&words(&line.replace(" --words", "")));
        let (ask, how) = of(&format!("{CALL} --over 3")).expect("a call");
        assert_eq!(ask.words, WordsTo::Socket(3));
        assert!(matches!(how, How::Over(3)));
        assert!(of(&format!("{CALL} --over 3 --say 4 --verdict 5")).is_none());
        assert!(of(&format!("{CALL} --over 3 --pid 9 --go /g")).is_none());
        assert!(of(&format!("{CALL} --over 3 -- echo")).is_none());
    }

    #[test]
    fn a_flag_of_another_kind() {
        let starts = |line: &str| of_start(&words(&format!("{line} -- echo"))).is_some();
        assert!(starts(CALL));
        for flag in [
            "--trigg8 5c1f09aa",
            "--strikes no",
            "--plain",
            "--timeout 5",
            "--within 5",
            "--under /d",
        ] {
            assert!(!starts(&format!("{CALL} {flag}")), "of {flag}");
        }
        let sock = CALL.replace("--trigg call", "--trigg sock://github.events");
        assert!(starts(&format!("{sock} --trigg8 5c1f09aa --strikes no")));
        assert!(!starts(&format!("{sock} --plain")));
    }
}
