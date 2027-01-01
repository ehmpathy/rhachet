//! .what = the flat file as it should be now: compiled anew where a source of it has changed
//! .why  = a limit written in a storm binds the very next invocation, with no command that anyone has to run
#![forbid(unsafe_code)]

use std::path::Path;

use crate::budgets::Budgets;
use crate::settle::{compile, Settled};

/// where it can't be made anew, what is there still binds: an old budget is nearer to what was asked for than none
pub fn budgets_now(tree: &Path) -> Budgets {
    let found = Budgets::of_tree(tree);
    if let Some(budgets) = &found {
        if budgets.is_of_now(tree) {
            return found.unwrap_or_else(|| Budgets::of_text(""));
        }
    }
    if compile(tree) != Settled::Not {
        if let Some(budgets) = Budgets::of_tree(tree) {
            return budgets;
        }
    }
    found.unwrap_or_else(|| Budgets::of_text(""))
}
