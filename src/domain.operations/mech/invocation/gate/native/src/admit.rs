//! .what = may this invocation begin? its marker, its budget, its spot in the tree of nodes, and a place in each width
//! .why  = no invocation starts on a fact from before a wait. so each look is here, in one order, and after a wait all are
//!   asked again
#![forbid(unsafe_code)]

use std::fs::File;
use std::os::fd::{AsRawFd, OwnedFd};
use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::args::Ask;
use crate::boxes::{calls_beside, Keeps};
use crate::budgets::{Budgets, Limits};
use crate::cgroup::Node;
use crate::invoker::{Invoker, InvokerNow, Sums};
use crate::limits;
use crate::marker::Marker;
use crate::place::TreeDir;
use crate::ready::keeps_of;
use crate::record::Widths;
use crate::settle::{wake_unwaited, Job};
use crate::sources::budgets_now;
use crate::sys;
use crate::text::TriggKind;
use crate::watch::SumLimits;
use crate::width::{
    take_all, wait_for, wanted_now, widths_of, Crowd, FullBy, Place, Takes, Waited, Width,
};
use crate::words::{Refused, Unable};

/// how long till a call looks again, where a peer that only tried a place had it for an instant
const INSTANT: Duration = Duration::from_millis(5);
/// beside a box: what is called by a process that a keeper keeps up, its own invocation long over
const CALLED_BY_KEPT: &str = "kept";

/// who asks, and where
pub struct Door<'a> {
    pub ask: &'a Ask,
    pub dir: &'a TreeDir,
    /// the user's own service
    pub base: &'a Path,
    pub invoker: Option<Invoker>,
    pub signals: &'a File,
    /// readable once whoever started the gate is over
    pub invoker_over: Option<&'a OwnedFd>,
    pub whence: Whence,
}

/// is whoever asks inside the disk fence of another invocation?
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Whence {
    Open,
    Fence,
}

pub struct Admitted {
    pub budgets: Budgets,
    pub spot: Spot,
    pub places: Vec<Place>,
    /// how many there are at each width, with this one
    pub widths: Widths,
    pub waited_us: u64,
}

pub enum Admission {
    In(Admitted),
    Refused(Turned),
    /// whoever asked is gone, or was told to end, as it waited for that room. one that lives on hears that naught began
    Gone(Turned),
}

/// one that was turned away, and all that its record and its strike go by
pub struct Turned {
    pub cause: Refused,
    pub waited_us: u64,
    /// what would have bound it
    pub limits: Limits,
    /// how many were at work at the width that was full
    pub at_work: Option<u64>,
}

impl Door<'_> {
    /// `span` is what a hook's event has left, where it says so
    pub fn admit(&self, span: Option<Duration>) -> Result<Admission, Unable> {
        let most = limits::HOOK_ROOM_WAIT.span();
        let until = sys::awake_ns() + span.map_or(most, |span| span.min(most)).as_nanos() as u64;
        let mut kept: Option<(usize, Place)> = None;
        // since when it is in line. a place that is free at once is no wait
        let mut in_line: Option<u64> = None;
        loop {
            let waited_us = in_line.map_or(0, |since| (sys::awake_ns() - since) / 1000);
            if let Some(marker) = Marker::of(self.ask, self.dir) {
                marker.count_refused();
                return Ok(Admission::Refused(Turned {
                    cause: Refused::Quarantined,
                    waited_us,
                    limits: Limits::default(),
                    at_work: None,
                }));
            }
            let budgets = budgets_now(&self.dir.tree);
            // what it leaves alive would be shut in its invoker's dir for life
            if self.whence == Whence::Fence && budgets.box_of(&self.ask.mech.address).is_some() {
                return Ok(Admission::Refused(Turned {
                    cause: Refused::KeeperInFence,
                    waited_us,
                    limits: budgets.of_invocation(self.ask),
                    at_work: None,
                }));
            }
            let spot = Spot::of(self, &budgets).ok_or(Unable::NoNode)?;
            let widths = self.widths(&budgets, &spot);
            let crowd = Crowd::of(self.dir, &budgets, self.base);
            let kept_at = kept.as_ref().and_then(|(at, _)| Some(*at));
            let full = match take_all(&widths, self.dir, &crowd, kept.take()) {
                Ok(places) => {
                    return Ok(Admission::In(Admitted {
                        widths: self.count_with_this(&widths, &spot, &crowd),
                        budgets,
                        spot,
                        places,
                        waited_us,
                    }))
                }
                Err(full) => full,
            };

            let since = *in_line.get_or_insert_with(sys::awake_ns);
            let width = &widths[full.at];
            let turned = || Turned {
                cause: width.refused(),
                waited_us: (sys::awake_ns() - since) / 1000,
                limits: budgets.of_invocation(self.ask),
                at_work: Some(width.count(&crowd)),
            };
            let left = Duration::from_nanos(until.saturating_sub(sys::awake_ns()));
            if !left.is_zero() && self.ask.kind == TriggKind::Hook {
                match wait_for(
                    width,
                    self.dir,
                    &crowd,
                    left,
                    self.signals,
                    self.invoker_over,
                ) {
                    Waited::Place(place) => kept = Some((full.at, place)),
                    Waited::Fewer => {}
                    Waited::Gone => return Ok(Admission::Gone(turned())),
                    Waited::TimeUp => {
                        self.let_others_know(&widths, full.at, kept_at);
                        return Ok(Admission::Refused(turned()));
                    }
                }
                continue;
            }
            if !left.is_zero() && full.by == FullBy::Instant {
                if self.is_gone_within(INSTANT) {
                    return Ok(Admission::Gone(turned()));
                }
                continue;
            }
            self.let_others_know(&widths, full.at, kept_at);
            return Ok(Admission::Refused(turned()));
        }
    }

    /// how many there are at each width as this one begins, itself among them where it counts
    fn count_with_this(&self, widths: &[Width; 3], spot: &Spot, crowd: &Crowd) -> Widths {
        let sums = &spot.sums.at;
        let theirs = if sums.tree8 == self.dir.tree8 {
            None
        } else {
            // its invoker is of another worktree, and so are the sums it is in
            TreeDir::found_by(&sums.tree8)
                .and_then(|dir| Some(Crowd::of(&dir, &Budgets::of_text(""), self.base)))
        };
        let in_sums = theirs.as_ref().unwrap_or(crowd);
        let this = u64::from(spot.in_sums == Takes::Place);
        Widths {
            skill: widths[2].count(crowd) + 1,
            role: in_sums.count_below(&sums.role) + this,
            repo: in_sums.count_below(&sums.tree) + this,
        }
    }

    fn widths(&self, budgets: &Budgets, spot: &Spot) -> [Width; 3] {
        widths_of(self.ask, budgets, self.base, &spot.above, spot.in_sums)
    }

    /// an invocation is over: each width above it is looked at, by what it allows by now
    pub fn wanted_after(&self, slug: &str, spot: &Spot) -> Option<Job> {
        let budgets = Budgets::of_tree(&self.dir.tree).unwrap_or_else(|| Budgets::of_text(""));
        self.wanted(&self.widths(&budgets, spot), slug)
    }

    /// an event leaves its name first, so whoever leaves a place there from now on has it asked again. the caller isn't told yet
    /// that it is refused, so it waits on no wake of a peer
    fn let_others_know(&self, widths: &[Width; 3], full: usize, kept: Option<usize>) {
        if let (TriggKind::Sock, Some(trigg8)) = (self.ask.kind, &self.ask.trigg8) {
            widths[full].leave_name(self.dir, trigg8);
        }
        // it had a place for a moment in each width before the full one, and a peer may have found that taken. never the full
        // one itself: its own name may be there, and it would wake itself without end
        let mut had: Vec<Width> = widths[..full].to_vec();
        had.extend(
            kept.filter(|at| *at > full)
                .and_then(|at| widths.get(at))
                .cloned(),
        );
        if let Some(job) = self.wanted(&had, "") {
            wake_unwaited(self.dir, self.base, &job);
        }
    }

    /// at these widths someone may have been let in by now: an event of a sock is never at wait by itself
    fn wanted(&self, widths: &[Width], over: &str) -> Option<Job> {
        let crowd = || {
            let budgets = Budgets::of_tree(&self.dir.tree).unwrap_or_else(|| Budgets::of_text(""));
            Crowd::of(self.dir, &budgets, self.base)
        };
        let awake = wanted_now(widths, self.dir, crowd, over);
        (!awake.is_empty()).then_some(Job::Awake(awake))
    }

    fn is_gone_within(&self, span: Duration) -> bool {
        let invoker = self.invoker_over.map_or(-1, |fd| fd.as_raw_fd());
        let due = sys::wait_any(
            &[
                (self.signals.as_raw_fd(), sys::READABLE),
                (invoker, sys::READABLE),
            ],
            Some(span),
        );
        due[1] || (due[0] && sys::heard_an_end(self.signals))
    }
}

/// where its node goes: below its invoker's, or in its own role's
pub struct Spot {
    pub above: Node,
    pub sums: SumLimits,
    /// does it take a place in the sums it is in?
    pub in_sums: Takes,
}

impl Spot {
    fn of(door: &Door, budgets: &Budgets) -> Option<Spot> {
        let Door { ask, dir, base, .. } = door;
        let mut in_sums = Takes::Place;
        if let Some(invoker) = &door.invoker {
            let now = invoker.now();
            let beside = calls_beside(&invoker.node);
            if keeps_of(ask, budgets) == Keeps::Up {
                // what it leaves up outlives whoever called, so it is in its own role's sums. its place is that one's all the same
                if now == InvokerNow::Alive {
                    in_sums = Takes::None;
                }
            } else if now == InvokerNow::Alive {
                let sums = limits_of(invoker.sums.clone(), budgets, dir, base);
                return Some(Spot {
                    above: beside
                        .map_or_else(|| invoker.node.clone(), |calls| calls.below(&invoker.slug)),
                    sums,
                    in_sums: Takes::None,
                });
            } else if invoker.sums.tree8 == dir.tree8 {
                // what is left of a task that is over is no task to be part of, in a worktree that isn't even this one
                let sums = limits_of(invoker.sums.clone(), budgets, dir, base);
                return Some(Spot {
                    above: beside.map_or_else(
                        || invoker.sums.role.below(&ask.mech.own),
                        |calls| calls.below(CALLED_BY_KEPT),
                    ),
                    sums,
                    in_sums: Takes::Place,
                });
            }
        }
        let node = match budgets.node_of(&ask.mech.role_address()) {
            Some(node) => base.join(node),
            // no flat file, or a role that came after it: still a node of its own, with no sum on it
            None => {
                let tree = budgets
                    .node_of("*")
                    .map_or_else(|| Path::new("rhachet").join(&dir.tree8), PathBuf::from);
                base.join(tree)
                    .join(format!("{}.{}", ask.mech.repo, ask.mech.role))
            }
        };
        let sums = limits_of(Sums::of(&node, base)?, budgets, dir, base);
        Some(Spot {
            above: Node(node.join(&ask.mech.own)),
            sums,
            in_sums,
        })
    }
}

/// what the two sums at that spot allow, by the flat file of the worktree they are of
fn limits_of(at: Sums, budgets: &Budgets, dir: &TreeDir, base: &Path) -> SumLimits {
    let read;
    let theirs = if at.tree8 == dir.tree8 {
        budgets
    } else {
        // as it stands: whether its sources have changed is for a start in that worktree to ask
        let found = TreeDir::found_by(&at.tree8).and_then(|dir| Budgets::of_tree(&dir.tree));
        read = found.unwrap_or_else(|| Budgets::of_text(""));
        &read
    };
    let role = at
        .role
        .0
        .strip_prefix(base)
        .ok()
        .and_then(|node| theirs.role_at(node));
    let role = role.map_or_else(Default::default, |role| theirs.of_sum(role));
    let repo = theirs.of_sum("*");
    SumLimits::of(at, role, repo)
}
