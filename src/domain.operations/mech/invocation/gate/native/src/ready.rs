//! .what = the nodes that systemd keeps for an invocation, there before it starts: those of its sums, and a keeper's box
//! .why  = where systemd won't, or takes too long, no one waits on: it runs in plain nodes, and says which key binds no one
#![forbid(unsafe_code)]

use std::path::Path;

use crate::admit::Spot;
use crate::args::{Ask, HookKind};
use crate::boxes::{Keeps, Kept};
use crate::budgets::{BoxOfMech, Budgets, Key, Limits};
use crate::cgroup::Node;
use crate::marker::Marker;
use crate::place::TreeDir;
use crate::relay::{Relay, Wards, Whither};
use crate::settle;
use crate::slices::{self, Nodes};
use crate::text::TriggKind;
use crate::watch::SumLimits;

/// the keys that a box has a limit for
const OF_BOX: [Key; 3] = [Key::CpuRate, Key::Ram, Key::Depth];

/// does it leave aught up, on purpose? a guard never does: a tool call waits on it, and its shell is to end
pub fn keeps_of(ask: &Ask, budgets: &Budgets) -> Keeps {
    let is_guard = ask.kind == TriggKind::Hook && ask.hook == HookKind::Guard;
    match budgets.box_of(&ask.mech.address) {
        Some(_) if !is_guard => Keeps::Up,
        _ => Keeps::Naught,
    }
}

pub struct Ready {
    pub spot: Spot,
    pub limits: Limits,
    /// the box it goes in; none for one that is no keeper, and for one whose box could not be made
    pub kept: Option<Kept>,
    /// what is beside a keeper till it is over
    pub relay: Option<Relay>,
    /// each key that binds no one, once
    pub unkept: Vec<Key>,
    /// what its engines are to be found by
    pub env: Vec<(String, String)>,
    pub said: Vec<String>,
    /// each signal that came meanwhile
    pub early: Vec<i32>,
}

/// all of it; none where its trigg was quarantined meanwhile, maybe by what was read of its box just now
pub fn ready(
    ask: &Ask,
    dir: &TreeDir,
    base: &Path,
    budgets: &Budgets,
    spot: Spot,
    wards: &Wards,
) -> Option<Ready> {
    let mut ready = Ready {
        spot,
        limits: budgets.of_invocation(ask),
        kept: None,
        relay: None,
        unkept: Vec::new(),
        env: Vec::new(),
        said: Vec::new(),
        early: Vec::new(),
    };
    let one = match keeps_of(ask, budgets) {
        Keeps::Up => budgets.box_of(&ask.mech.address),
        Keeps::Naught => None,
    };
    let wanted = slices::all_wanted(&ready.spot.sums, dir);
    let mut whither = Whither::Plain;
    match &one {
        Some(one) if !slices::is_stuck(dir, &one.slice) => {
            whither = ready.hear(ask, dir, base, one, &wanted, wards);
        }
        _ if !wanted.is_empty() => {
            let at = &ready.spot.sums.at;
            // its invoker may be of another worktree, and so are the sums it is in then
            let theirs = if at.tree8 == dir.tree8 {
                Some(dir.tree.clone())
            } else {
                TreeDir::found_by(&at.tree8).and_then(|dir| Some(dir.tree))
            };
            if let Some(tree) = theirs {
                settle::slice(&tree, &wanted);
            }
        }
        _ => {}
    }
    if whither == Whither::Quarantined {
        return None;
    }

    let look = slices::look_again(&ready.spot.sums, &wanted, dir);
    ready.note_unkept(look.unkept);
    if look.nodes == Nodes::Gone {
        let sums = &ready.spot.sums;
        let plain = slices::plain_sums(&sums.at, &ask.mech, base);
        ready.spot.above = plain.role.below(&ask.mech.own);
        ready.spot.sums = SumLimits::of(plain, sums.role.clone(), sums.repo.clone());
    }
    let Some(one) = one else { return Some(ready) };

    // in its box, that box's limits bind it. in a plain node those same limits are its own, and what it starts elsewhere has none
    if let (Whither::Box(node), Nodes::There) = (whither, look.nodes) {
        ready.spot.above = Node(base.join(node));
        let kept = Kept::of(ready.spot.above.clone(), &one.slice, &dir.tree, &ask.mech);
        kept.sweep();
        ready.kept = Some(kept);
        for key in OF_BOX {
            ready.limits.set(key, None);
        }
        return Some(ready);
    }
    ready.relay = None;
    for key in OF_BOX {
        if let Some(limit) = one.limits.get(key) {
            ready.limits.set(key, Some(limit.clone()));
            ready.note_unkept(vec![key]);
        }
    }
    Some(ready)
}

impl Ready {
    /// what its relay says ahead of the start
    fn hear(
        &mut self,
        ask: &Ask,
        dir: &TreeDir,
        base: &Path,
        one: &BoxOfMech,
        wanted: &[String],
        wards: &Wards,
    ) -> Whither {
        let Ok(mut relay) = Relay::start(ask, dir, base, wanted) else {
            return Whither::Plain;
        };
        let ahead = relay.ahead(wards);
        self.note_unkept(ahead.unkept);
        self.env = ahead.env;
        self.said = ahead.said;
        self.early = ahead.early;
        match ahead.whither {
            Whither::Box(_) => {
                slices::note_well(dir, &one.slice);
                self.relay = Some(relay);
            }
            Whither::Late => {
                slices::note_stuck(dir, &one.slice);
                // it may have struck for the box, and been ended before it could say so
                if Marker::of(ask, dir).is_some() {
                    return Whither::Quarantined;
                }
            }
            Whither::Plain | Whither::Quarantined => {}
        }
        ahead.whither
    }

    fn note_unkept(&mut self, keys: Vec<Key>) {
        for key in keys {
            if !self.unkept.contains(&key) {
                self.unkept.push(key);
            }
        }
    }
}
