//! .what = who called: where a process sits in the kernel's tree → the invocation it is of, and whose sums that one is in
//! .why  = the kernel knows it whatever a skill does to its env. and the node, the place, and the record all ask this one
//!   answer, so the three can't differ
#![forbid(unsafe_code)]

use std::fs;
use std::path::{Path, PathBuf};

use crate::budgets::Budgets;
use crate::cgroup::Node;
use crate::life::{is_over, is_slug};
use crate::place::{box_dir, TreeDir};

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

    /// `<repo>.<role>`, whose node `role` is. a plain node has that name, and a slice a hash, which the flat file of its
    /// worktree knows
    pub fn role_name(&self) -> Option<String> {
        let node = &self.role;
        if !node.is_slice() {
            return Some(node.0.file_name()?.to_string_lossy().into_owned());
        }
        let budgets = Budgets::of_tree(&TreeDir::found_by(&self.tree8)?.tree)?;
        self.role_name_in(&budgets)
    }

    fn role_name_in(&self, budgets: &Budgets) -> Option<String> {
        let base = self.tree.0.parent()?.parent()?;
        let address = budgets.role_at(self.role.0.strip_prefix(base).ok()?)?;
        let (repo, role) = address.strip_prefix("repo=")?.split_once("/role=")?;
        Some(format!("{repo}.{role}"))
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
    fn whose_node_it_is() {
        let base = Path::new("/cg/user@1000.service");
        let plain = Sums::of(&base.join("rhachet/deadbeef/a.b/skill=c"), base).expect("sums");
        assert_eq!(plain.role_name().as_deref(), Some("a.b"));
        let at = "rhachet.slice/rhachet-deadbeef.slice/rhachet-deadbeef-0a1b2c3d.slice";
        let slice = Sums::of(&base.join(at).join("skill=c"), base).expect("sums");
        let named = Budgets::of_text(&format!("v\t1\t1.0.0\nnode\trepo=.this/role=any\t{at}\n"));
        assert_eq!(slice.role_name_in(&named).as_deref(), Some(".this.any"));
        // one that the file has no more
        assert_eq!(slice.role_name_in(&Budgets::of_text("")), None);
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
