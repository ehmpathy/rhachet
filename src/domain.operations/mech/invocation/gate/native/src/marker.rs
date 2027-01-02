//! .what = is this invocation quarantined? up to 16 paths, a file check each: this skill or all, this trigg or all, this clone or
//!   all, in the worktree and in the grove; and as many more while a marker waits in ram for its disk
//! .why  = a marker binds by where it is, never by what is in it: so one that a crash cut short still refuses
#![forbid(unsafe_code)]

use std::fs::OpenOptions;
use std::io::Write;
use std::os::unix::fs::OpenOptionsExt;
use std::path::{Path, PathBuf};

use crate::args::Ask;
use crate::limits;
use crate::place::TreeDir;
use crate::text::path_segment;

const IN_TREE: &str = ".agent/.cache/repo=rhachet/skill=mech/quarantine";
const IN_GROVE: &str = ".rhachet/quarantine";
/// in the worktree's runtime dir
const UNWRITTEN: &str = "unwritten";

/// a marker that is there, by its path with no suffix: its count of refused calls is beside it
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Marker(PathBuf);

impl Marker {
    /// the first that binds this invocation
    pub fn of(ask: &Ask, dir: &TreeDir) -> Option<Marker> {
        let mut places = vec![dir.tree.join(IN_TREE)];
        if let Some(home) = std::env::var_os("HOME").filter(|home| !home.is_empty()) {
            places.push(Path::new(&home).join(IN_GROVE));
        }
        // one that waits in ram for a disk that was full. it is rare, so one look says that there is none
        let unwritten = dir.dir.join(UNWRITTEN);
        if unwritten.is_dir() {
            places.push(unwritten);
        }
        for path in all_paths(ask) {
            for place in &places {
                let at = place.join(&path);
                if with_suffix(&at, "json").exists() {
                    return Some(Marker(at));
                }
            }
        }
        None
    }

    /// one more byte: its size is how many it turned away. past its most it stays as it is, and is told as "more than"
    pub fn count_refused(&self) {
        let path = with_suffix(&self.0, "refused");
        let Ok(mut file) = OpenOptions::new()
            .append(true)
            .create(true)
            .mode(0o600)
            .open(path)
        else {
            return;
        };
        // one byte past the most is what says that there were more
        if file
            .metadata()
            .is_ok_and(|stat| stat.len() <= limits::REFUSED_COUNT_SIZE.count)
        {
            let _ = file.write_all(b".");
        }
    }
}

/// each path below a place, the narrowest first
fn all_paths(ask: &Ask) -> Vec<PathBuf> {
    let skill = Path::new(&format!("repo={}", path_segment(&ask.mech.repo)))
        .join(format!("role={}", path_segment(&ask.mech.role)))
        .join(own_of(ask));
    let mut paths = Vec::with_capacity(8);
    for skill in [skill, PathBuf::from("repo=all/role=all/skill=all")] {
        for trigg in [Some(ask.trigg.as_str()), None] {
            for clone in [ask.clone.as_deref(), None] {
                let path = skill
                    .join(format!("trigg={}", segment_or_all(trigg)))
                    .join(format!("clone={}", segment_or_all(clone)));
                if !paths.contains(&path) {
                    paths.push(path);
                }
            }
        }
    }
    paths
}

/// a skill whose own name is `all` is no word for each of them
fn own_of(ask: &Ask) -> String {
    match ask.mech.own.strip_prefix("skill=") {
        Some(name) => format!("skill={}", path_segment(name)),
        None => ask.mech.own.clone(),
    }
}

fn segment_or_all(one: Option<&str>) -> String {
    one.map_or_else(|| "all".to_string(), path_segment)
}

/// a trigg has dots of its own, so a suffix goes behind the name and takes the place of none
fn with_suffix(path: &Path, suffix: &str) -> PathBuf {
    let mut text = path.as_os_str().to_os_string();
    text.push(format!(".{suffix}"));
    PathBuf::from(text)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::args::of_start;
    use std::ffi::OsString;

    fn ask(line: &str) -> Ask {
        let line = format!("--tree /t --invoke - --words {line} -- x");
        let words: Vec<OsString> = line
            .split(' ')
            .flat_map(|word| [OsString::from(word)])
            .collect();
        of_start(&words).expect("an ask").0
    }

    #[test]
    fn each_path_once() {
        let paths = all_paths(&ask(
            "--skill skill://repo=a/role=b/skill=c.d --trigg cron://PT1H --clone 0a-1",
        ));
        assert_eq!(paths.len(), 8);
        assert_eq!(
            paths[0],
            Path::new("repo=a/role=b/skill=c.d/trigg=cron%3A%2F%2FPT1H/clone=0a-1")
        );
        assert_eq!(
            paths[7],
            Path::new("repo=all/role=all/skill=all/trigg=all/clone=all")
        );
        // with no clone, half of them are the same
        assert_eq!(
            all_paths(&ask("--skill skill://repo=a/role=b/skill=c --trigg call")).len(),
            4
        );
    }

    #[test]
    fn a_skill_by_the_name_of_all() {
        let paths = all_paths(&ask(
            "--skill skill://repo=all/role=all/skill=all --trigg call",
        ));
        assert_eq!(
            paths[0],
            Path::new("repo=%61ll/role=%61ll/skill=%61ll/trigg=call/clone=all")
        );
    }

    #[test]
    fn a_suffix_takes_the_place_of_no_part() {
        assert_eq!(
            with_suffix(Path::new("/q/clone=a.b"), "json"),
            Path::new("/q/clone=a.b.json")
        );
    }
}
