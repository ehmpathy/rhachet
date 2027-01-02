//! .what = the flat file: each limit there is here, compiled ahead, so a start reads no yaml and chooses naught
//! .why  = the first line that fits wins. so what binds an invocation is one walk, in some microseconds
#![forbid(unsafe_code)]

use std::fs;
use std::os::unix::fs::MetadataExt;
use std::path::Path;

use crate::args::Ask;
use crate::text::tsv_field;

/// each key a budget may have, in the order of no file: a file names its own order
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Key {
    Wall,
    Cpu,
    CpuRate,
    Ram,
    DiskSize,
    DiskRate,
    Width,
    Depth,
}

impl Key {
    pub const ALL: [Key; 8] = [
        Key::Wall,
        Key::Cpu,
        Key::CpuRate,
        Key::Ram,
        Key::DiskSize,
        Key::DiskRate,
        Key::Width,
        Key::Depth,
    ];

    pub fn name(self) -> &'static str {
        match self {
            Key::Wall => "time.wall",
            Key::Cpu => "time.cpu",
            Key::CpuRate => "iron.cpu.rate",
            Key::Ram => "iron.ram.size",
            Key::DiskSize => "iron.disk.size",
            Key::DiskRate => "iron.disk.rate",
            Key::Width => "proc.width",
            Key::Depth => "proc.depth",
        }
    }

    pub fn of(name: &str) -> Option<Key> {
        Key::ALL.into_iter().find(|key| key.name() == name)
    }

    pub fn is_disk(self) -> bool {
        matches!(self, Key::DiskSize | Key::DiskRate)
    }
}

/// how much, as the kernel counts it, and the layer that said so. a rate of cpu is in thousandths of a core
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Limit {
    pub count: u64,
    pub layer: String,
}

/// a limit for each key that has one
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Limits([Option<Limit>; 8]);

impl Limits {
    pub fn get(&self, key: Key) -> Option<&Limit> {
        self.0[key as usize].as_ref()
    }

    pub fn count(&self, key: Key) -> Option<u64> {
        Some(self.get(key)?.count)
    }

    pub fn set(&mut self, key: Key, limit: Option<Limit>) {
        self.0[key as usize] = limit;
    }

    pub fn has_any(&self) -> bool {
        Key::ALL.into_iter().any(|key| self.get(key).is_some())
    }

    /// each disk key that has a limit here
    pub fn disk_keys(&self) -> impl Iterator<Item = Key> + '_ {
        Key::ALL
            .into_iter()
            .filter(|key| key.is_disk() && self.get(*key).is_some())
    }

    pub fn has_disk(&self) -> bool {
        self.disk_keys().next().is_some()
    }

    pub fn has_any_but_disk(&self) -> bool {
        Key::ALL
            .into_iter()
            .any(|key| !key.is_disk() && self.get(key).is_some())
    }
}

/// a keeper's box: the slice it is, and the limits on it
pub struct BoxOfMech {
    pub slice: String,
    pub limits: Limits,
}

pub struct Budgets {
    lines: Vec<Vec<String>>,
    /// which key each value is of, by where it stands; none for one that a newer rhachet knows and this one doesn't
    keys: Vec<Option<Key>>,
}

const FILE: &str = ".agent/.cache/repo=rhachet/skill=mech/budgets.tsv";
const FORM: &str = "1";

impl Budgets {
    /// what this worktree's file says; none where there is none to read
    pub fn of_tree(tree: &Path) -> Option<Budgets> {
        Some(Budgets::of_text(&fs::read_to_string(tree.join(FILE)).ok()?))
    }

    pub fn of_text(text: &str) -> Budgets {
        let mut lines: Vec<Vec<String>> = Vec::new();
        for line in text.lines() {
            lines.push(
                line.split('\t')
                    .flat_map(|field| [tsv_field(field)])
                    .collect(),
            );
        }
        let keys = lines
            .iter()
            .find(|line| line[0] == "key")
            .map_or(Vec::new(), |line| {
                line[1..].iter().flat_map(|name| [Key::of(name)]).collect()
            });
        Budgets { lines, keys }
    }

    /// is it in this gate's own form, and was it made from what is there now?
    pub fn is_of_now(&self, tree: &Path) -> bool {
        let form = self.of_word("v").next().and_then(|line| line.get(1));
        if form.is_none_or(|form| form != FORM) || self.keys.is_empty() || self.keys.contains(&None)
        {
            return false;
        }
        let changed = |path: &str| {
            let stat = fs::metadata(tree.join(path)).ok()?;
            // a file older than 1970 has a time below 0, and node says that one so too
            let at = i128::from(stat.mtime()) * 1_000_000_000 + i128::from(stat.mtime_nsec());
            Some((at.to_string(), stat.size().to_string()))
        };
        self.of_word("src").all(|line| {
            match (line.as_slice(), line.get(3).and_then(|path| changed(path))) {
                ([_, at, _, _], None) => at == "-",
                ([_, at, size, _], Some(now)) => *at == now.0 && *size == now.1,
                _ => false,
            }
        }) && self.of_word("dir").all(|line| {
            match (line.as_slice(), line.get(2).and_then(|path| changed(path))) {
                ([_, at, _], Some(now)) => *at == now.0,
                _ => false,
            }
        })
    }

    /// what binds one invocation: the first `per` line that fits it
    pub fn of_invocation(&self, ask: &Ask) -> Limits {
        let any_of_role = format!("{}/*", ask.mech.role_address());
        let fits = |line: &&Vec<String>| {
            let [_, skill, trigg, invoke, role, ..] = line.as_slice() else {
                return false;
            };
            (*skill == ask.mech.address || *skill == any_of_role || skill == "*")
                && (*trigg == ask.trigg || trigg == "*")
                && (*invoke == ask.invoke || invoke == "*")
                && (role == "*" || ask.role.as_ref() == Some(role))
        };
        self.of_word("per")
            .find(fits)
            .map_or(Limits::default(), |line| self.limits_in(&line[5..]))
    }

    /// what a role's invocations may use together, or, by `*`, the repo's
    pub fn of_sum(&self, whose: &str) -> Limits {
        let line = self
            .of_word("sum")
            .find(|line| line.get(1).is_some_and(|one| one == whose));
        line.map_or(Limits::default(), |line| self.limits_in(&line[2..]))
    }

    /// where a role's node is, or, by `*`, the worktree's: below the user's own service
    pub fn node_of(&self, whose: &str) -> Option<&str> {
        let line = self
            .of_word("node")
            .find(|line| line.get(1).is_some_and(|one| one == whose))?;
        Some(line.get(2)?.as_str())
    }

    /// the role whose node that is
    pub fn role_at(&self, node: &Path) -> Option<&str> {
        let line = self
            .of_word("node")
            .find(|line| line[1] != "*" && line.get(2).is_some_and(|at| Path::new(at) == node))?;
        Some(line[1].as_str())
    }

    pub fn box_of(&self, skill: &str) -> Option<BoxOfMech> {
        let (_, one) = self.boxes().find(|(address, _)| *address == skill)?;
        Some(one)
    }

    /// each keeper here, by its address
    pub fn boxes(&self) -> impl Iterator<Item = (&str, BoxOfMech)> + '_ {
        self.of_word("box").filter_map(|line| {
            let one = BoxOfMech {
                slice: line.get(2)?.clone(),
                limits: self.limits_in(&line[3..]),
            };
            Some((line[1].as_str(), one))
        })
    }

    /// the dirs that a role's disk sum totals, or, by `*`, the repo's
    pub fn disk_dirs_of(&self, whose: &str) -> Vec<&str> {
        let mut dirs = Vec::new();
        for line in self.of_word("disk") {
            if let [_, role, dir, ..] = line.as_slice() {
                if whose == "*" || role == whose {
                    dirs.push(dir.as_str());
                }
            }
        }
        dirs
    }

    fn of_word<'a>(&'a self, word: &'a str) -> impl Iterator<Item = &'a Vec<String>> + 'a {
        self.lines.iter().filter(move |line| line[0] == word)
    }

    fn limits_in(&self, fields: &[String]) -> Limits {
        let mut limits = Limits::default();
        for (field, key) in fields.iter().zip(&self.keys) {
            let (Some(key), Some((count, layer))) = (key, field.split_once(':')) else {
                continue;
            };
            if let Ok(count) = count.parse() {
                limits.set(
                    *key,
                    Some(Limit {
                        count,
                        layer: layer.to_string(),
                    }),
                );
            }
        }
        limits
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::args::of_start;
    use std::ffi::OsString;

    const TEXT: &str = "v\t1\t1.0.0\n\
        key\ttime.wall\tiron.ram.size\tmoon.phase\n\
        tree\t0a1b2c3d\n\
        per\tskill://repo=a/role=b/skill=c\tcall\t*\t*\t1000:repo.trigg\t-\t-\n\
        per\tskill://repo=a/role=b/skill=c\t*\t*\t*\t2000:skill\t64:skill\t9:skill\n\
        per\trepo=a/role=b/*\t*\t*\t*\t3000:role.per.default\t-\t-\n\
        per\t*\t*\t*\t*\t-\t128:repo.per.default\t-\n\
        sum\t*\t-\t256:repo.sum\t-\n\
        node\t*\trhachet/0a1b2c3d\n\
        node\trepo=a/role=b\trhachet/0a1b2c3d/a.b\n";

    fn ask(skill: &str, trigg: &str) -> Ask {
        let line = format!("--tree /t --skill {skill} --trigg {trigg} --invoke - --words -- x");
        let words: Vec<OsString> = line
            .split(' ')
            .flat_map(|word| [OsString::from(word)])
            .collect();
        of_start(&words).expect("an ask").0
    }

    #[test]
    fn the_first_line_that_fits() {
        let budgets = Budgets::of_text(TEXT);
        let wall =
            |skill: &str, trigg: &str| budgets.of_invocation(&ask(skill, trigg)).count(Key::Wall);
        assert_eq!(wall("skill://repo=a/role=b/skill=c", "call"), Some(1000));
        assert_eq!(
            wall("skill://repo=a/role=b/skill=c", "cron://PT1H"),
            Some(2000)
        );
        assert_eq!(
            wall("skill://repo=a/role=b/skill=other", "call"),
            Some(3000)
        );
        assert_eq!(wall("skill://repo=a/role=bb/skill=c", "call"), None);
    }

    #[test]
    fn a_key_of_a_newer_rhachet_is_passed_over() {
        let budgets = Budgets::of_text(TEXT);
        let limits = budgets.of_invocation(&ask("skill://repo=a/role=b/skill=c", "cron://PT1H"));
        assert_eq!(limits.count(Key::Ram), Some(64));
        assert_eq!(limits.get(Key::Ram).expect("a limit").layer, "skill");
        // and this gate asks for a file of its own form
        assert!(!budgets.is_of_now(Path::new("/")));
    }

    #[test]
    fn sums_and_nodes() {
        let budgets = Budgets::of_text(TEXT);
        assert_eq!(budgets.of_sum("*").count(Key::Ram), Some(256));
        assert!(!budgets.of_sum("repo=a/role=b").has_any());
        assert_eq!(
            budgets.node_of("repo=a/role=b"),
            Some("rhachet/0a1b2c3d/a.b")
        );
        assert_eq!(
            budgets.role_at(Path::new("rhachet/0a1b2c3d/a.b")),
            Some("repo=a/role=b")
        );
    }
}
