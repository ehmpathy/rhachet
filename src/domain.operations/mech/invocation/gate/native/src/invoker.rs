//! .what = who called: where a process sits in the kernel's tree → the invocation it is of, and whose sums that one is in
//! .why  = the kernel knows it whatever a skill does to its env. and the node, the place, and the record all ask this one
//!   answer, so the three can't differ
#![forbid(unsafe_code)]

use std::fs;
use std::path::{Path, PathBuf};

use crate::cgroup::Node;
use crate::life::{is_over, is_slug};
use crate::place::box_dir;

/// a process that is inside an invocation
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Invoker {
    /// the nearest invocation it is in
    pub node: Node,
    pub slug: String,
    pub sums: Sums,
}

/// whose sums a node is in: a worktree's, and one role's there
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Sums {
    pub tree8: String,
    /// the worktree's one node
    pub tree: Node,
    pub role: Node,
}

/// is the invocation that called at work still?
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum InvokerNow {
    Alive,
    Over,
}

impl Sums {
    /// off one path: the worktree's node and the role's are its first parts below the user's own service
    pub fn of(node: &Path, base: &Path) -> Option<Sums> {
        let rest = node.strip_prefix(base).ok()?;
        let parts: Vec<&str> = rest.iter().filter_map(|part| part.to_str()).collect();
        let [first, second, role, ..] = parts[..] else {
            return None;
        };
        let tree8 = match first {
            "rhachet" => second,
            "rhachet.slice" => second.strip_prefix("rhachet-")?.strip_suffix(".slice")?,
            _ => return None,
        };
        let tree = Node(base.join(first).join(second));
        Some(Sums {
            tree8: tree8.to_string(),
            role: tree.below(role),
            tree,
        })
    }
}

impl Invoker {
    /// none for a person's call, a hook, a wake, or a clone: whatever is in no invocation
    pub fn of(path: &Path, base: &Path) -> Option<Invoker> {
        let sums = Sums::of(path, base)?;
        let node = path
            .ancestors()
            .take_while(|above| *above != base)
            .find(|above| slug_at(above).is_some())?;
        Some(Invoker {
            node: Node(node.to_path_buf()),
            slug: slug_at(node)?.to_string(),
            sums,
        })
    }

    pub fn now(&self) -> InvokerNow {
        match file_of(&self.slug) {
            Some(path) if !is_over(&path) => InvokerNow::Alive,
            _ => InvokerNow::Over,
        }
    }

    /// each invocation it is in, itself first
    pub fn all_above(node: &Path) -> Vec<String> {
        node.ancestors()
            .filter_map(slug_at)
            .flat_map(|slug| [slug.to_string()])
            .collect()
    }
}

fn slug_at(node: &Path) -> Option<&str> {
    node.file_name()?.to_str().filter(|name| is_slug(name))
}

/// the file of an invocation, in whichever worktree's dir has it: its name is its own on the whole box
pub fn file_of(slug: &str) -> Option<PathBuf> {
    let dirs = fs::read_dir(box_dir()?).ok()?;
    dirs.flatten()
        .flat_map(|dir| [dir.path().join("invocations").join(slug)])
        .find(|path| path.exists())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn off_one_path() {
        let base = Path::new("/cg/user@1000.service");
        let one = "0a1b2c3d-1-2";
        let two = "0a1b2c3d-3-4";
        let inside = base.join(format!("rhachet/deadbeef/a.b/skill=c/{one}/{two}/own"));
        let invoker = Invoker::of(&inside, base).expect("an invoker");
        assert_eq!(invoker.slug, two);
        assert_eq!(invoker.sums.tree8, "deadbeef");
        assert_eq!(invoker.sums.role.0, base.join("rhachet/deadbeef/a.b"));
        assert_eq!(Invoker::all_above(&inside), [two, one]);
    }

    #[test]
    fn a_slice_names_its_worktree_too() {
        let base = Path::new("/cg/user@1000.service");
        let inside = base.join("rhachet.slice/rhachet-deadbeef.slice/a.b/skill=c");
        assert_eq!(Sums::of(&inside, base).expect("sums").tree8, "deadbeef");
        assert_eq!(Invoker::of(&inside, base), None);
    }

    #[test]
    fn no_invocation_of_ours() {
        let base = Path::new("/cg/user@1000.service");
        for path in [
            "app.slice/term.scope",
            "rhachet.gates",
            "rhachet.clones",
            "rhachet/deadbeef",
        ] {
            assert_eq!(Invoker::of(&base.join(path), base), None, "of {path}");
        }
    }
}
