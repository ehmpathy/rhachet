//! .what = the file of one invocation: who it is, what binds it, how it ended, and whether its gate is alive
//! .why  = a gate may die at any moment. whoever meets its file next then knows what is owed: a node to end, a strike, a record
//! .note = a tab between fields, a fact per line, each line whole in one append. a form only ever gains a line or a field
#![forbid(unsafe_code)]

use std::collections::BTreeMap;
use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::os::fd::{AsRawFd, RawFd};
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::args::{Ask, Strikes};
use crate::boxes::{calls_beside, Keeps};
use crate::budgets::{Key, Limits};
use crate::cgroup::Node;
use crate::place::TreeDir;
use crate::sys;
use crate::text::{life_field, life_text};
use crate::width::Place;
use crate::words::How;

/// a name that is unique on the box, and across its reboots
pub fn slug_of_now() -> String {
    let boot = fs::read_to_string("/proc/sys/kernel/random/boot_id").unwrap_or_default();
    format!(
        "{}-{}-{}",
        boot.get(..8).unwrap_or("00000000"),
        sys::since_boot_ns(),
        sys::own_pid()
    )
}

/// is that the name of an invocation, as one in a node's path is?
pub fn is_slug(name: &str) -> bool {
    let parts: Vec<&str> = name.split('-').collect();
    let digits = |part: &str| !part.is_empty() && part.bytes().all(|byte| byte.is_ascii_digit());
    matches!(parts[..], [boot, since, pid]
        if boot.len() == 8 && boot.bytes().all(|byte| byte.is_ascii_hexdigit()) && digits(since) && digits(pid))
}

/// whose life it is, as its first lines have it
pub struct Birth<'a> {
    pub slug: &'a str,
    pub ask: &'a Ask,
    pub actor: Option<&'a str>,
    /// none for one that was refused: naught of it is in any
    pub node: Option<&'a Node>,
    pub limits: &'a Limits,
    pub reach: Reach,
    pub keeps: Keeps,
    pub places: &'a [Place],
}

/// does any budget reach it? one that none reaches is only watched, and naught of it is ever ended by us
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Reach {
    Reached,
    Unreached,
}

pub struct Life {
    file: File,
    path: PathBuf,
}

impl Life {
    /// the file is locked before it has its name: so no peer ever sees one that reads as dead and isn't
    pub fn begin(dir: &TreeDir, birth: &Birth) -> io::Result<Life> {
        let mut text = String::from("v\t1\n");
        let ask = birth.ask;
        text.push_str(&line_of(&[
            "invocation",
            birth.slug,
            &ask.mech.address,
            &ask.trigg,
            &ask.invoke,
            ask.trigg8.as_deref().unwrap_or("-"),
            ask.clone.as_deref().unwrap_or("-"),
            birth.actor.unwrap_or("-"),
            &sys::since_boot_ns().to_string(),
            &birth
                .node
                .map_or("-".into(), |node| node.0.to_string_lossy()),
            if ask.strikes == Strikes::Yes {
                "yes"
            } else {
                "no"
            },
        ]));
        for key in Key::ALL {
            if let Some(limit) = birth.limits.get(key) {
                text.push_str(&line_of(&[
                    "value",
                    key.name(),
                    &limit.count.to_string(),
                    &limit.layer,
                ]));
            }
        }
        for place in birth.places {
            let n = place.n.map_or_else(|| "-".to_string(), |n| n.to_string());
            text.push_str(&line_of(&["place", &place.name, &n]));
        }
        if birth.reach == Reach::Unreached {
            text.push_str("unreached\n");
        }
        if birth.keeps == Keeps::Up {
            text.push_str("keeps\n");
        }
        let mut file = sys::file_unnamed_in(&dir.invocations())?;
        if !sys::try_lock(&file) {
            return Err(io::Error::last_os_error());
        }
        file.write_all(text.as_bytes())?;
        let path = dir.invocations().join(birth.slug);
        sys::name_file(&file, &path)?;
        Ok(Life { file, path })
    }

    /// one line more, whole
    pub fn note(&self, fields: &[&str]) {
        self.append(&line_of(fields));
    }

    pub fn append(&self, line: &str) {
        let _ = (&self.file).write_all(line.as_bytes());
    }

    /// a figure, in the unit that the limit of its key has; naught where this kernel has none
    pub fn figure(&self, name: &str, count: Option<u64>) {
        if let Some(count) = count {
            self.note(&["figure", name, &count.to_string()]);
        }
    }

    /// all it says by now
    pub fn told(&self) -> Told {
        Told::of(&self.path).unwrap_or_default()
    }

    /// what a child of ours keeps open, so that the lock stays on
    pub fn fd(&self) -> RawFd {
        self.file.as_raw_fd()
    }

    pub fn verdict(&self, how: How) {
        let (word, cause) = how.words();
        self.note(&["verdict", word, cause.as_deref().unwrap_or("-")]);
    }

    /// the wall as it is now: an init may have written one since, and its line is the last
    pub fn wall(&self) -> Option<u64> {
        self.told()
            .values
            .iter()
            .rev()
            .find(|(key, _)| *key == Key::Wall)?
            .1
    }

    /// it is on record: the name goes first, and the lock with this file
    pub fn forget(self) {
        self.forget_now();
    }

    /// the same, of one that never began
    pub fn forget_now(&self) {
        let _ = fs::remove_file(&self.path);
    }
}

/// one fact, as an invocation's file and a settler's jobs both have it
pub fn line_of(fields: &[&str]) -> String {
    let fields: Vec<String> = fields
        .iter()
        .flat_map(|field| [life_field(field)])
        .collect();
    format!("{}\n", fields.join("\t"))
}

/// what a file tells, as far as a gate asks
#[derive(Debug, Default)]
pub struct Told {
    pub skill: String,
    pub trigg: String,
    pub invoke: String,
    pub trigg8: Option<String>,
    pub clone: Option<String>,
    pub actor: Option<String>,
    pub node: Option<PathBuf>,
    /// how it ended, or `refused`; and the cause, where that has one
    pub verdict: Option<(String, Option<String>)>,
    /// each key that no one could bind it by
    pub unkept: Vec<String>,
    /// why: the box, where it is so of any one of them. none where each key was kept
    pub unkept_by: Option<UnkeptBy>,
    /// each process it left alive, by its program and first word
    pub left: Vec<String>,
    /// by name. the first one that a name was given stands
    pub figures: BTreeMap<String, u64>,
    /// its line for the ledger, where a settler is to write that: all but the strike, and the settler's own cost
    pub record: Option<String>,
    pub values: Vec<(Key, Option<u64>)>,
    /// each width it has a place in, and which place: none in a sum, where an invocation called it
    pub places: Vec<(String, Option<u64>)>,
    pub stage: Stage,
    pub reach: Option<Reach>,
    pub keeps: Keeps,
    pub box_now: BoxNow,
    /// how often a settler was tried
    pub settles: u64,
}

/// why a key binds it not
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum UnkeptBy {
    /// it is in its invoker's fence, and its writes are that one's
    Fence,
    Box,
}

/// was its box shut with it in there, by an order?
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum BoxNow {
    #[default]
    AsItWas,
    Shut,
}

/// how far along it is
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, PartialOrd, Ord)]
pub enum Stage {
    /// its gate never said `began`, so its invoker runs it with no gate: whatever is in its node is that one's
    #[default]
    Unbegun,
    AtWork,
    /// it has a verdict, so it has no place any more
    OnWayOut,
    /// naught of it is left
    Over,
}

impl Told {
    pub fn of(path: &Path) -> Option<Told> {
        Some(Told::of_text(&fs::read_to_string(path).ok()?))
    }

    pub fn of_text(text: &str) -> Told {
        let mut told = Told::default();
        // a last line that a crash cut short is no line
        for line in text
            .split_inclusive('\n')
            .filter_map(|line| line.strip_suffix('\n'))
        {
            let fields: Vec<String> = line
                .split('\t')
                .flat_map(|field| [life_text(field)])
                .collect();
            let at = |place: usize| fields.get(place).cloned().unwrap_or_default();
            let some_at = |place: usize| Some(at(place)).filter(|text| text != "-");
            match fields[0].as_str() {
                "invocation" => {
                    told.skill = at(2);
                    told.trigg = at(3);
                    told.invoke = at(4);
                    told.trigg8 = some_at(5);
                    told.clone = some_at(6);
                    told.actor = some_at(7);
                    told.node = Some(PathBuf::from(at(9)));
                    told.reach.get_or_insert(Reach::Reached);
                }
                "unreached" => told.reach = Some(Reach::Unreached),
                "keeps" => told.keeps = Keeps::Up,
                "shut" => told.box_now = BoxNow::Shut,
                "value" => told
                    .values
                    .extend(Key::of(&at(1)).zip(Some(at(2).parse().ok()))),
                "place" => told.places.push((at(1), at(2).parse().ok())),
                "began" => told.stage = told.stage.max(Stage::AtWork),
                "refused" => {
                    told.verdict = Some((at(0), some_at(1)));
                    told.stage = told.stage.max(Stage::OnWayOut);
                }
                "verdict" => {
                    told.verdict = Some((at(1), some_at(2)));
                    told.stage = told.stage.max(Stage::OnWayOut);
                }
                "unkept" => {
                    told.unkept.push(at(1));
                    let by = match at(2).as_str() {
                        "fence" => UnkeptBy::Fence,
                        _ => UnkeptBy::Box,
                    };
                    told.unkept_by = told.unkept_by.max(Some(by));
                }
                "left" => told.left.push(at(1)),
                "figure" => {
                    if let Ok(count) = at(2).parse() {
                        told.figures.entry(at(1)).or_insert(count);
                    }
                }
                "record" => told.record = Some(at(1)),
                "over" => told.stage = Stage::Over,
                "settle" => told.settles += 1,
                _ => {}
            }
        }
        told
    }
}

/// is that invocation at work or on its way out, or is it over? its gate has the lock for as long as it isn't
pub fn is_over(path: &Path) -> bool {
    let Ok(file) = File::open(path) else {
        return true;
    };
    if sys::try_lock(&file) {
        return true;
    }
    Told::of(path).is_none_or(|told| told.stage == Stage::Over)
}

/// the file of one whose gate died, now with this gate's lock on it
pub struct Dead {
    pub life: Life,
    pub slug: String,
    pub told: Told,
}

/// each file here with no gate alive. a file whose name is gone by the time we have its lock ended in order
pub fn all_dead(dir: &TreeDir) -> Vec<Dead> {
    let mut all = Vec::new();
    for entry in fs::read_dir(dir.invocations())
        .into_iter()
        .flatten()
        .flatten()
    {
        let path = entry.path();
        let Ok(file) = OpenOptions::new().read(true).append(true).open(&path) else {
            continue;
        };
        if !sys::try_lock(&file) || !is_named(&file, &path) {
            continue;
        }
        let Some(told) = Told::of(&path) else {
            continue;
        };
        let slug = entry.file_name().to_string_lossy().into_owned();
        all.push(Dead {
            life: Life { file, path },
            slug,
            told,
        });
    }
    all
}

fn is_named(file: &File, path: &Path) -> bool {
    match (file.metadata(), fs::metadata(path)) {
        (Ok(opened), Ok(named)) => (opened.ino(), opened.dev()) == (named.ino(), named.dev()),
        _ => false,
    }
}

impl Dead {
    pub fn node(&self, base: &Path) -> Option<Node> {
        let node = self.told.node.as_ref()?;
        node.starts_with(base).then(|| Node(node.clone()))
    }

    /// end what its gate would have. what is there still of a keeper that ended by itself, or by a ctrl-c, is what it keeps up
    pub fn end(&self, node: &Node) {
        let is_ours = self.told.reach == Some(Reach::Reached) && self.told.stage > Stage::Unbegun;
        if !is_ours {
            return;
        }
        let is_left_on_purpose = self.told.keeps == Keeps::Up
            && matches!(
                &self.told.verdict,
                Some((how, cause)) if how == "ended" || cause.as_deref() == Some("interrupted")
            );
        if !is_left_on_purpose && node.is_there() {
            node.kill();
            node.wait_empty(Duration::from_secs(1));
        }
        if let (Some(calls), false) = (calls_beside(node), is_left_on_purpose) {
            calls.below(&self.slug).kill();
        }
    }
}

/// `own/`, the invocation's own, and each one above that is an invocation's and has naught in it by now
pub fn remove_nodes(node: &Node) {
    if !node.below("own").remove() {
        return;
    }
    for above in node.0.ancestors() {
        let is_invocation = above
            .file_name()
            .and_then(|name| name.to_str())
            .is_some_and(is_slug);
        if !is_invocation || !Node(above.to_path_buf()).remove() {
            return;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_name_of_ours() {
        assert!(is_slug("0a1b2c3d-123456789-42"));
        assert!(is_slug(&slug_of_now()));
        for bad in [
            "own",
            "skill=a-b-c",
            "0a1b2c3d-1-",
            "0a1b2c3-1-2",
            "0a1b2c3d-1-2-3",
        ] {
            assert!(!is_slug(bad), "of {bad}");
        }
    }

    #[test]
    fn a_file_read_back() {
        let told = Told::of_text(
            "v\t1\ninvocation\ts\tskill://a\tcall\t-\t-\t-\t-\t5\t/n%09x\tyes\nvalue\ttime.wall\t1000\tskill\n\
             place\trepo\t-\nplace\tskill\t2\nmoon\tfull\nvalue\ttime.wall\t-\t-\nverdict\tended\t-\nfigure\tfreed.ram\t9\n\
             figure\tfreed.ram\t0\nover\nsettle\t1\nsett",
        );
        assert_eq!(told.verdict, Some(("ended".to_string(), None)));
        assert_eq!(told.figures.get("freed.ram"), Some(&9));
        assert_eq!(told.node, Some(PathBuf::from("/n\tx")));
        assert_eq!(told.values, [(Key::Wall, Some(1000)), (Key::Wall, None)]);
        assert_eq!(
            told.places,
            [("repo".to_string(), None), ("skill".to_string(), Some(2))]
        );
        assert_eq!(
            (told.stage, told.settles, told.reach),
            (Stage::Over, 1, Some(Reach::Reached))
        );
    }
}
