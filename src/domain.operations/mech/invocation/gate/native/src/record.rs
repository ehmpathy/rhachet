//! .what = one invocation as one line of the box's ledger: who, on what, how it ended, what it used, and how full all was around it
//! .why  = the gate has every figure as the invocation ends, so it alone writes this. a settler adds a strike to that line, and
//!   composes none of its own
#![forbid(unsafe_code)]

use std::fs::{self, OpenOptions};
use std::io::Write;
use std::os::unix::fs::{MetadataExt, OpenOptionsExt};
use std::path::{Path, PathBuf};

use crate::away::{AwayUse, Most};
use crate::budgets::Key;
use crate::cgroup::{pressure_us_in, Node};
use crate::disk::{DiskSeen, DiskUse};
use crate::invoker::Sums;
use crate::json::{
    bytes, bytes_per_second, cores, date_of, moment, object, or_null, span, tasks, text,
    text_within, texts_within, Grain,
};
use crate::life::Told;
use crate::limits::{self, Builtin};
use crate::place::{dir_at, TreeDir};
use crate::sys;
use crate::text::TriggKind;
use crate::watch::{cache_of, Loss};

/// how many there were at each of the three widths as it began, itself among them
#[derive(Clone, Copy, Debug, Default)]
pub struct Widths {
    pub skill: u64,
    pub role: u64,
    pub repo: u64,
}

/// what was so as it began, for what only a difference can tell
pub struct Before {
    pub widths: Widths,
    role_us: Option<u64>,
    repo_us: Option<u64>,
    /// when these were read. on a busy box its record may be made seconds after it ended, and its peers work on
    at_ns: u64,
}

impl Before {
    pub fn of(sums: &Sums, widths: Widths) -> Before {
        Before {
            widths,
            role_us: cpu_us_of(&sums.role),
            repo_us: cpu_us_of(&sums.tree),
            at_ns: sys::awake_ns(),
        }
    }
}

/// where the figures of one that is over are read. its nodes have to be there still
pub struct Seen<'a> {
    pub slug: &'a str,
    pub told: &'a Told,
    pub own: &'a Node,
    pub sums: Option<&'a Sums>,
    /// none where no one saw it begin and end, as where its gate died
    pub wall_us: Option<u64>,
    pub before: Option<&'a Before>,
    /// none where its writes weren't counted
    pub disk: Option<&'a DiskSeen>,
    /// what it used where a tool of the box moved it; none where naught of it was moved
    pub away: Option<AwayUse>,
    /// a keeper's box, where it was in one
    pub kept: Option<&'a Node>,
}

fn disk_use(of: &DiskUse) -> String {
    object(&[
        ("size", bytes_of(of.bytes)),
        (
            "rate",
            or_null(of.rate.and_then(|rate| Some(bytes_per_second(rate)))),
        ),
    ])
}

/// the record's `report`, and when its figures were read. a box's cpu rises on while its line is made, and a rate is over the
/// span between two such reads
pub struct Report {
    text: String,
    read_ns: u64,
}

impl Seen<'_> {
    pub fn report(&self) -> Report {
        let read_ns = sys::wall_ns();
        let around = self.around();
        let text = object(&[
            ("used", self.used()),
            ("slowed", self.slowed()),
            ("cleanup", self.cleanup()),
            (
                "unkept",
                texts_within(&self.told.unkept, limits::RECORD_SIZE.count as usize),
            ),
            ("around", around),
        ]);
        Report { text, read_ns }
    }

    /// a figure of its own node, or of a sum's, with what was moved out of there
    fn with_away(&self, figure: Option<u64>, of: impl Fn(&AwayUse) -> u64) -> Option<u64> {
        let more = self.away.as_ref().map_or(0, of);
        figure.and_then(|figure| Some(figure.saturating_add(more)))
    }

    /// the same for a peak. none where what was moved has a peak that no one can tell: its own node's alone would be less than
    /// it had
    fn with_most(&self, figure: Option<u64>, of: impl Fn(&Most) -> u64) -> Option<u64> {
        let most = match &self.away {
            Some(away) => away.most?,
            None => Most::default(),
        };
        figure.and_then(|figure| Some(figure.saturating_add(of(&most))))
    }

    fn used(&self) -> String {
        let of_span = |us: Option<u64>| or_null(us.and_then(|us| Some(span(us, Grain::Ms))));
        let peak = self.with_most(self.own.figure("memory.peak"), |most| most.ram);
        let cache = self.own.is_there().then(|| cache_of(self.own));
        let ram = object(&[
            ("max", bytes_of(peak)),
            ("cache", bytes_of(self.with_most(cache, |most| most.cache))),
        ]);
        let cpu_us = self.with_away(cpu_us_of(self.own), |away| away.cpu_us);
        let depth = self.with_most(self.own.figure("pids.peak"), |most| most.tasks);
        let width = self.before.and_then(|before| Some(before.widths.skill));
        object(&[
            (
                "time",
                object(&[("wall", of_span(self.wall_us)), ("cpu", of_span(cpu_us))]),
            ),
            (
                "iron",
                object(&[
                    ("ram", object(&[("size", ram)])),
                    (
                        "disk",
                        or_null(self.disk.and_then(|disk| Some(disk_use(&disk.own)))),
                    ),
                ]),
            ),
            (
                "proc",
                object(&[
                    ("width", tasks_of(width)),
                    ("depth", object(&[("max", tasks_of(depth))])),
                ]),
            ),
        ])
    }

    fn slowed(&self) -> String {
        let spread = self.own.figure_of("cpu.stat", "throttled_usec");
        let has_rate = self.told.values.iter().any(|(key, _)| *key == Key::CpuRate);
        let mut by_budget = Vec::new();
        if let (true, Some(us)) = (has_rate, spread) {
            by_budget.push((Key::CpuRate.name(), span(us, Grain::Ms)));
        }
        if let Some(us) = self.disk.and_then(|disk| disk.slowed_us) {
            by_budget.push((Key::DiskRate.name(), span(us, Grain::Ms)));
        }
        // one pressure has both waits in it, for a rate and for a busy box, and no figure of the kernel parts the two. the rate's
        // own count is once per core, so never less than its part of that pressure: what is left is the least the box made it
        // wait. by one process that spun, 2278 ms of a rate's wait gave 1829 ms of pressure; by four, 8347 ms gave 2844 ms
        let by_box = self
            .with_away(pressure_us_of(self.own), |away| away.pressure_us)
            .and_then(|us| Some(span(us.saturating_sub(spread.unwrap_or(0)), Grain::Ms)));
        object(&[("byBudget", object(&by_budget)), ("byBox", or_null(by_box))])
    }

    fn cleanup(&self) -> String {
        let figure = |name: &str| self.told.figures.get(name).copied();
        let (ram, depth) = (figure("freed.ram"), figure("freed.depth"));
        let freed = (ram.is_some() || depth.is_some()).then(|| {
            object(&[
                (
                    "iron",
                    object(&[("ram", object(&[("size", bytes_of(ram))]))]),
                ),
                ("proc", object(&[("depth", tasks_of(depth))])),
            ])
        });
        object(&[
            (
                "left",
                texts_within(&self.told.left, most(&limits::RECORD_LEFT)),
            ),
            ("freed", or_null(freed)),
        ])
    }

    fn around(&self) -> String {
        let load = fs::read_to_string("/proc/loadavg")
            .ok()
            .and_then(|text| text.split(' ').next()?.parse::<f64>().ok())
            .and_then(|load| Some(load.to_string()));
        let sums = self.sums.and_then(|sums| {
            let of_role = sums.role_name()?;
            let before = self.before;
            Some(object(&[
                ("tree8", text(&sums.tree8)),
                (
                    "role",
                    self.sum(
                        &sums.role,
                        &of_role,
                        before.and_then(|before| before.role_us),
                        before.and_then(|before| Some(before.widths.role)),
                    ),
                ),
                (
                    "repo",
                    self.sum(
                        &sums.tree,
                        "*",
                        before.and_then(|before| before.repo_us),
                        before.and_then(|before| Some(before.widths.repo)),
                    ),
                ),
            ]))
        });
        let disk = self.disk.and_then(|disk| {
            Some(object(&[
                ("role", disk_use(&disk.role)),
                ("repo", disk_use(&disk.repo)),
            ]))
        });
        object(&[
            ("load1", or_null(load)),
            ("sums", or_null(sums)),
            ("box", or_null(self.kept.and_then(|node| self.of_box(node)))),
            ("disk", or_null(disk)),
        ])
    }

    /// how full its box is, as `getOneMechBoxUse` has it too; none where that is gone by now
    fn of_box(&self, node: &Node) -> Option<String> {
        let ram = object(&[
            ("now", bytes_of(node.figure("memory.current"))),
            ("max", bytes_of(node.figure("memory.peak"))),
            ("cache", bytes_of(Some(cache_of(node)))),
        ]);
        let depth = object(&[
            ("now", tasks_of(node.figure("pids.current"))),
            ("max", tasks_of(node.figure("pids.peak"))),
        ]);
        let cpu = cpu_us_of(node).and_then(|us| Some(span(us, Grain::Ms)));
        let mut by_budget = Vec::new();
        if let Some(us) = node.figure_of("cpu.stat", "throttled_usec") {
            by_budget.push((Key::CpuRate.name(), span(us, Grain::Ms)));
        }
        Some(object(&[
            ("node", name_of(node, self.slug)?),
            ("time", object(&[("cpu", or_null(cpu))])),
            ("iron", object(&[("ram", object(&[("size", ram)]))])),
            ("proc", object(&[("depth", depth)])),
            ("slowed", object(&[("byBudget", object(&by_budget))])),
        ]))
    }

    fn sum(&self, node: &Node, of: &str, before_us: Option<u64>, width: Option<u64>) -> String {
        // a peer's work that was moved is in that peer's own record, and not in here
        let cpu_us = self.with_away(cpu_us_of(node), |away| away.cpu_us);
        let peak = self.with_most(node.figure("memory.peak"), |most| most.ram);
        let rate =
            before_us
                .zip(cpu_us)
                .zip(self.before)
                .and_then(|((used_before, used), before)| {
                    // over the span between the two reads, never over our own wall: the sum is of its peers too
                    let span_us = (sys::awake_ns().saturating_sub(before.at_ns) / 1000).max(1);
                    Some(cores(
                        used.saturating_sub(used_before).saturating_mul(1000) / span_us,
                    ))
                });
        let ram = object(&[
            ("now", bytes_of(node.figure("memory.current"))),
            ("max", bytes_of(peak)),
        ]);
        object(&[
            ("of", text_within(of, most(&limits::RECORD_OF))),
            ("node", or_null(name_of(node, self.slug))),
            (
                "iron",
                object(&[
                    ("cpu", object(&[("rate", or_null(rate))])),
                    ("ram", object(&[("size", ram)])),
                ]),
            ),
            ("proc", object(&[("width", tasks_of(width))])),
        ])
    }
}

/// the kernel's own number of a node, within one boot
fn name_of(node: &Node, slug: &str) -> Option<String> {
    let number = fs::metadata(&node.0).ok()?.ino();
    Some(text(&format!("{}.{number}", slug.get(..8)?)))
}

fn most(limit: &Builtin) -> usize {
    limit.count as usize
}

fn bytes_of(count: Option<u64>) -> String {
    or_null(count.and_then(|count| Some(bytes(count))))
}

fn tasks_of(count: Option<u64>) -> String {
    or_null(count.and_then(|count| Some(tasks(count))))
}

fn cpu_us_of(node: &Node) -> Option<u64> {
    node.figure_of("cpu.stat", "usage_usec")
}

fn pressure_us_of(node: &Node) -> Option<u64> {
    pressure_us_in(&node.text("cpu.pressure")?)
}

/// all that a line needs beside what the invocation's own file tells
pub struct Line<'a> {
    pub slug: &'a str,
    pub dir: &'a TreeDir,
    pub told: &'a Told,
    /// none where no one saw it: then it is as of now
    pub ended_ns: Option<u64>,
    /// none where it began and no one could read that, which is as good as lost
    pub exit: Option<i32>,
    pub loss: Loss,
    pub waited_us: Option<u64>,
    /// none for one that never began
    pub report: Option<Report>,
    pub by: By,
}

/// whose cost is in it?
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum By {
    /// its own gate's
    Gate,
    /// none's: that gate is gone, and whoever reaps has a record of its own
    Peer,
}

impl Line<'_> {
    pub fn text(&self) -> String {
        let told = self.told;
        // what its figures are of, or now where it has none
        let (report, seen_ns) = match &self.report {
            Some(report) => (Some(report.text.clone()), report.read_ns),
            None => (None, sys::wall_ns()),
        };
        let tree = self.dir.tree.to_string_lossy();
        // a name of ours in the place of a path that is too long, since a cut one would name no worktree
        let whole = text(&tree);
        let tree = match whole.len() - 2 > most(&limits::RECORD_TREE) {
            true => text(&self.dir.tree8),
            false => whole,
        };
        let invoker = object(&[
            (
                "actor",
                or_null(
                    told.actor
                        .as_ref()
                        .and_then(|actor| Some(text_within(actor, most(&limits::RECORD_ACTOR)))),
                ),
            ),
            (
                "clone",
                or_null(told.clone.as_ref().and_then(|clone| Some(text(clone)))),
            ),
        ]);
        object(&[
            ("kind", text("invocation")),
            ("slug", text(self.slug)),
            ("occurredAt", moment(self.ended_ns.unwrap_or(seen_ns))),
            ("observedAt", moment(seen_ns)),
            ("tree", tree),
            ("invoked", self.invoked()),
            ("invoker", invoker),
            ("outcome", self.outcome()),
            ("strike", or_null(None)),
            (
                "waited",
                or_null(self.waited_us.and_then(|us| Some(span(us, Grain::Ms)))),
            ),
            ("report", or_null(report)),
            ("overhead", or_null((self.by == By::Gate).then(overhead))),
        ])
    }

    fn invoked(&self) -> String {
        let told = self.told;
        let mut fields = vec![
            (
                "skill",
                text_within(&told.skill, most(&limits::RECORD_SKILL)),
            ),
            (
                "trigg",
                text_within(&told.trigg, most(&limits::RECORD_TRIGG)),
            ),
        ];
        let kind = TriggKind::of(&told.trigg);
        if kind.is_some_and(|kind| kind != TriggKind::Call) {
            let invoke = text_within(&told.invoke, most(&limits::RECORD_INVOKE));
            fields.push(("invoke", invoke));
        }
        if matches!(kind, Some(TriggKind::Cron | TriggKind::Sock)) {
            let trigg8 = told.trigg8.as_ref().and_then(|trigg8| Some(text(trigg8)));
            fields.push(("trigg8", or_null(trigg8)));
        }
        object(&fields)
    }

    fn outcome(&self) -> String {
        let mut fields = vec![("watch", text("watched"))];
        let verdict = self.told.verdict.as_ref();
        let cause = verdict.and_then(|(_, cause)| cause.as_deref());
        let exit = self.exit;
        match (verdict.map_or("", |(how, _)| how.as_str()), cause, exit) {
            ("ended", _, Some(exit)) => {
                let loss = match self.loss {
                    Loss::None => None,
                    Loss::HostKill => Some(text("host-kill")),
                };
                fields.push(("how", text("ended")));
                fields.push(("exit", exit.to_string()));
                fields.push(("loss", or_null(loss)));
            }
            (how @ ("cancelled" | "refused"), Some(cause), _) => {
                fields.push(("how", text(how)));
                match cause.split_once(' ') {
                    Some((cause, by)) => {
                        fields.push(("cause", text(cause)));
                        fields.push(("spentBy", text(by)));
                    }
                    None => fields.push(("cause", text(cause))),
                }
            }
            ("timedout", _, _) => fields.push(("how", text("timedout"))),
            _ => fields.push(("how", text("lost"))),
        }
        object(&fields)
    }
}

/// what this gate used by now
fn overhead() -> String {
    let status = fs::read_to_string("/proc/self/status").unwrap_or_default();
    let ram = status
        .lines()
        .find_map(|line| line.strip_prefix("VmHWM:"))
        .and_then(|rest| rest.trim().strip_suffix(" kB")?.parse::<u64>().ok())
        .map_or(0, |kib| kib * 1024);
    let cpu = span(sys::own_cpu_us(), Grain::Fine);
    object(&[
        ("time", object(&[("cpu", cpu)])),
        (
            "iron",
            object(&[("ram", object(&[("size", object(&[("max", bytes(ram))]))]))]),
        ),
    ])
}

/// what came of an append to the ledger
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Written {
    Yes,
    /// and the ledger's own size is to be looked at
    YesAndDue,
    No,
}

/// one line more, in the file of today
pub fn append(line: &str) -> Written {
    let Some(home) = std::env::var_os("HOME").filter(|home| !home.is_empty()) else {
        return Written::No;
    };
    append_in(&Path::new(&home).join(".rhachet/ledger"), line)
}

fn append_in(dir: &Path, line: &str) -> Written {
    let path: PathBuf = dir.join(format!("{}.jsonl", date_of(sys::wall_ns())));
    let open = || {
        OpenOptions::new()
            .append(true)
            .create(true)
            .mode(0o600)
            .open(&path)
    };
    // the dir is there for all but the first one ever
    let file = open().or_else(|_| dir_at(dir).and_then(|()| open()));
    let Ok(mut file) = file else {
        return Written::No;
    };
    let line = format!("{line}\n");
    // in one write, so no peer's line lands inside of it
    if file.write(line.as_bytes()).ok() != Some(line.len()) {
        return Written::No;
    }
    let size = file.metadata().map_or(0, |stat| stat.len());
    let before = size.saturating_sub(line.len() as u64);
    let every = limits::LEDGER_CHECK_EVERY.count;
    match before == 0 || size / every > before / every {
        true => Written::YesAndDue,
        false => Written::Yes,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// a letter that takes six bytes as json has it, so a cut may fall inside one
    const WIDE: &str = "\u{1}";

    fn dir_of(tree: &str) -> TreeDir {
        TreeDir {
            tree: PathBuf::from(tree),
            tree8: "0a1b2c3d".to_string(),
            dir: PathBuf::from("/run"),
        }
    }

    fn told_of(verdict: &str, cause: Option<&str>) -> Told {
        Told {
            skill: "skill://repo=a/role=b/skill=c".to_string(),
            trigg: "call".to_string(),
            invoke: "-".to_string(),
            verdict: Some((
                verdict.to_string(),
                cause.and_then(|cause| Some(cause.to_string())),
            )),
            ..Told::default()
        }
    }

    fn line_of(told: &Told, exit: Option<i32>) -> String {
        Line {
            slug: "0a1b2c3d-1-2",
            dir: &dir_of("/t"),
            told,
            ended_ns: Some(0),
            exit,
            loss: Loss::None,
            waited_us: Some(0),
            report: None,
            by: By::Peer,
        }
        .text()
    }

    /// a 17ms hook whose record was made 1000s after: its peers used 2000s of cpu in all that time, so 2 cores
    #[test]
    fn the_rate_of_a_sum_is_over_the_span_between_its_reads() {
        let dir = std::env::temp_dir().join(format!("gate-rate-{}", sys::own_pid()));
        fs::create_dir_all(&dir).expect("a dir");
        fs::write(dir.join("cpu.stat"), "usage_usec 2000000000\n").expect("a file");
        let node = Node(dir.clone());
        let told = told_of("ended", None);
        let before = Before {
            widths: Widths::default(),
            role_us: Some(0),
            repo_us: Some(0),
            at_ns: 0,
        };
        let of = |at_ns: u64| {
            let before = Before { at_ns, ..before };
            Seen {
                slug: "0a1b2c3d-1-2",
                told: &told,
                own: &node,
                sums: None,
                wall_us: Some(17_000),
                before: Some(&before),
                disk: None,
                away: None,
                kept: None,
            }
            .sum(&node, "*", before.repo_us, None)
        };
        let said = of(sys::awake_ns().saturating_sub(1_000_000_000_000));
        fs::remove_dir_all(&dir).expect("gone");
        assert!(
            said.contains("\"rate\":\"CORE 1.99") || said.contains("\"rate\":\"CORE 2\""),
            "{said}"
        );
    }

    /// a line is made seconds after its figures were read: a journal is asked, a dispatcher is waited for
    #[test]
    fn a_line_is_of_the_moment_that_its_figures_were_read() {
        let told = told_of("ended", None);
        let line = Line {
            slug: "0a1b2c3d-1-2",
            dir: &dir_of("/t"),
            told: &told,
            ended_ns: Some(1_000_000_000),
            exit: Some(0),
            loss: Loss::None,
            waited_us: None,
            report: Some(Report {
                text: "{}".to_string(),
                read_ns: 2_000_000_000,
            }),
            by: By::Gate,
        };
        let text = line.text();
        let (ended, read) = (moment(1_000_000_000), moment(2_000_000_000));
        let whole = format!("\"occurredAt\":{ended},\"observedAt\":{read}");
        assert!(text.contains(&whole), "{whole} in {text}");

        // and that moment is one of the read itself
        let before = sys::wall_ns();
        let node = Node(PathBuf::from("/no/such/node"));
        let seen = Seen {
            slug: "0a1b2c3d-1-2",
            told: &told,
            own: &node,
            sums: None,
            wall_us: None,
            before: None,
            disk: None,
            away: None,
            kept: None,
        };
        let report = seen.report();
        assert!((before..=sys::wall_ns()).contains(&report.read_ns));
    }

    /// what was moved to a node that has others' peak in it has none that we can tell, and its cpu all the same
    #[test]
    fn a_peak_that_is_not_ours_is_not_told() {
        let dir = std::env::temp_dir().join(format!("gate-peak-{}", sys::own_pid()));
        fs::create_dir_all(&dir).expect("a dir");
        for (file, text) in [
            ("cpu.stat", "usage_usec 1000000\n"),
            ("memory.peak", "1024\n"),
            ("memory.stat", "file 0\n"),
            ("pids.peak", "2\n"),
        ] {
            fs::write(dir.join(file), text).expect("a file");
        }
        let (node, told) = (Node(dir.clone()), told_of("ended", None));
        let used_with = |most: Option<Most>| {
            let seen = Seen {
                slug: "0a1b2c3d-1-2",
                told: &told,
                own: &node,
                sums: None,
                wall_us: None,
                before: None,
                disk: None,
                away: Some(AwayUse {
                    cpu_us: 2_000_000,
                    pressure_us: 0,
                    most,
                }),
                kept: None,
            };
            seen.used()
        };
        let most = Most {
            ram: 1024,
            cache: 0,
            tasks: 3,
        };
        let (known, unknown) = (used_with(Some(most)), used_with(None));
        fs::remove_dir_all(&dir).expect("gone");
        for (said, depth) in [(&known, "\"TASK 5\""), (&unknown, "null")] {
            assert!(said.contains("\"cpu\":\"PT3S\""), "{said}");
            assert!(
                said.contains(&format!("\"depth\":{{\"max\":{depth}}}")),
                "{said}"
            );
        }
        assert!(
            unknown.contains("{\"max\":null,\"cache\":null}"),
            "{unknown}"
        );
    }

    #[test]
    fn how_each_one_ended() {
        for (verdict, cause, exit, outcome) in [
            (
                "ended",
                None,
                Some(3),
                "\"how\":\"ended\",\"exit\":3,\"loss\":null}",
            ),
            // no one could read its exit
            ("ended", None, None, "\"how\":\"lost\"}"),
            (
                "cancelled",
                Some("time.wall"),
                None,
                "\"how\":\"cancelled\",\"cause\":\"time.wall\"}",
            ),
            (
                "cancelled",
                Some("role-spent peers"),
                None,
                "\"how\":\"cancelled\",\"cause\":\"role-spent\",\"spentBy\":\"peers\"}",
            ),
            (
                "refused",
                Some("skill-full"),
                None,
                "\"how\":\"refused\",\"cause\":\"skill-full\"}",
            ),
            ("timedout", None, None, "\"how\":\"timedout\"}"),
        ] {
            let line = line_of(&told_of(verdict, cause), exit);
            let whole = format!("\"outcome\":{{\"watch\":\"watched\",{outcome}");
            assert!(line.contains(&whole), "{whole} in {line}");
        }
        let lost = line_of(
            &Told {
                verdict: None,
                ..told_of("", None)
            },
            Some(0),
        );
        assert!(lost.contains("\"how\":\"lost\""));
    }

    #[test]
    fn what_a_person_typed_is_in_no_record() {
        let mut told = told_of("ended", None);
        told.invoke = "secret".to_string();
        assert!(!line_of(&told, Some(0)).contains("secret"));
        told.trigg = "hook://brain.onStop".to_string();
        assert!(line_of(&told, Some(0)).contains("\"invoke\":\"secret\"}"));
        told.trigg = "cron://PT1H".to_string();
        told.trigg8 = Some("5c1f09aa".to_string());
        assert!(line_of(&told, Some(0)).contains("\"trigg8\":\"5c1f09aa\"}"));
    }

    /// each field at its most, and each number at its widest
    #[test]
    fn the_largest_one_fits() {
        let long = WIDE.repeat(4000);
        let mut told = told_of("cancelled", Some("role-spent peers"));
        told.skill = long.clone();
        told.trigg = format!("cron://{long}");
        told.invoke = long.clone();
        told.trigg8 = Some("5c1f09aa".to_string());
        told.actor = Some(long.clone());
        told.clone = Some("8c1f0a52-6d0b-4c1e-9a77-0f5b1d2e3c44".to_string());
        told.left = vec![long.clone(), long.clone()];
        for key in Key::ALL {
            told.unkept.push(key.name().to_string());
            told.values.push((key, Some(u64::MAX)));
        }
        let widest = 9_999_999_999_999_999;
        for name in ["freed.ram", "freed.depth"] {
            told.figures.insert(name.to_string(), widest);
        }

        // a node with files that a test may write
        let dir = std::env::temp_dir().join(format!("gate-record-{}", sys::own_pid()));
        let own = Node(dir.join("own"));
        let sum = Node(dir.join("x".repeat(200)));
        for node in [&own, &sum] {
            fs::create_dir_all(&node.0).expect("a dir");
            for file in ["memory.peak", "memory.current", "pids.peak"] {
                fs::write(node.0.join(file), widest.to_string()).expect("a file");
            }
            let stat = format!("usage_usec {widest}\nthrottled_usec {widest}\n");
            fs::write(node.0.join("cpu.stat"), stat).expect("a file");
            fs::write(node.0.join("memory.stat"), format!("file {widest}\n")).expect("a file");
            let pressure = format!("some avg10=0.00 total={}\n", widest * 3);
            fs::write(node.0.join("cpu.pressure"), pressure).expect("a file");
        }
        let sums = Sums {
            tree8: "0a1b2c3d".to_string(),
            tree: sum.clone(),
            role: sum.clone(),
        };
        let slug = "0a1b2c3d-9999999999999999999-4194304";
        let used = DiskUse {
            bytes: Some(widest),
            rate: Some(widest),
        };
        let before = Before {
            widths: Widths {
                skill: widest,
                role: widest,
                repo: widest,
            },
            role_us: Some(0),
            repo_us: Some(0),
            at_ns: 0,
        };
        let on_disk = DiskSeen {
            own: used,
            role: used,
            repo: used,
            slowed_us: Some(widest),
        };
        // one in a box has no disk key, so no record has both
        for (disk, kept) in [(Some(&on_disk), None), (None, Some(&sum))] {
            let seen = Seen {
                slug,
                told: &told,
                own: &own,
                sums: Some(&sums),
                wall_us: Some(widest),
                before: Some(&before),
                disk,
                // each figure is told as one sum, so it is no wider with this
                away: None,
                kept,
            };
            let line = Line {
                slug,
                dir: &dir_of(&format!("/{}", "t".repeat(383))),
                told: &told,
                ended_ns: None,
                exit: None,
                loss: Loss::HostKill,
                waited_us: Some(widest),
                report: Some(seen.report()),
                by: By::Gate,
            }
            .text();
            // a settler may add a strike to it, of 160 bytes at its widest
            let most = limits::RECORD_SIZE.count as usize - 160;
            assert!(line.len() < most, "{} bytes: {line}", line.len());
            assert!(line.contains("tttt"));
        }
        fs::remove_dir_all(&dir).expect("gone");
    }

    #[test]
    fn a_worktree_with_a_long_path_goes_by_its_hash() {
        let told = told_of("ended", None);
        let dir = dir_of(&format!("/{}", "t".repeat(3000)));
        let line = Line {
            slug: "0a1b2c3d-1-2",
            dir: &dir,
            told: &told,
            ended_ns: None,
            exit: Some(0),
            loss: Loss::None,
            waited_us: None,
            report: None,
            by: By::Gate,
        };
        assert!(line.text().contains("\"tree\":\"0a1b2c3d\""));
    }

    #[test]
    fn a_ledger_is_looked_at_as_a_day_begins() {
        let dir = std::env::temp_dir().join(format!("gate-ledger-{}", sys::own_pid()));
        let nested = dir.join("a/b");
        assert_eq!(append_in(&nested, "{}"), Written::YesAndDue);
        assert_eq!(append_in(&nested, "{}"), Written::Yes);
        // a dir that is a file takes no line
        let file = dir.join("file");
        fs::write(&file, "").expect("a file");
        assert_eq!(append_in(&file, "{}"), Written::No);
        fs::remove_dir_all(&dir).expect("gone");
    }
}
