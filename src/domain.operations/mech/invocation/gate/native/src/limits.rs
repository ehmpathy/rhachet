//! .what = the figures rhachet sets for itself, as far as the gate has a use for them: `MECH_BUILTIN_LIMITS`
//! .why  = no role and no repo can change these. a test asks the gate for its own, and compares
#![forbid(unsafe_code)]

use std::time::Duration;

/// one figure: its name in the table, and how much, in ms or in bytes or plain
pub struct Builtin {
    pub name: &'static str,
    pub count: u64,
}

impl Builtin {
    pub const fn span(&self) -> Duration {
        Duration::from_millis(self.count)
    }
}

const fn figure(name: &'static str, count: u64) -> Builtin {
    Builtin { name, count }
}

const KIB: u64 = 1024;
const MIB: u64 = 1024 * KIB;

pub const STDERR_KEPT: Builtin = figure("stderrKept", MIB);
pub const PATH_SEGMENT_SIZE: Builtin = figure("pathSegmentSize", 200);
pub const SIGNAL_WAIT: Builtin = figure("signalWait", 5_000);
pub const SETTLE_WALL: Builtin = figure("settleWall", 10_000);
pub const SETTLE_TRIES: Builtin = figure("settleTries", 3);
pub const AWAY_LOOK_FIRST: Builtin = figure("awayLookFirst", 250);
pub const AWAY_LOOK_MOST: Builtin = figure("awayLookMost", 2_000);
pub const RECORD_SIZE: Builtin = figure("recordSize", 4 * KIB);
pub const REFUSED_COUNT_SIZE: Builtin = figure("refusedCountSize", MIB);
pub const HOOK_ROOM_WAIT: Builtin = figure("hookRoomWait", 2_000);
pub const SOCK_WAIT_TOLD: Builtin = figure("sockWaitTold", 600_000);
pub const SLICE_WAIT: Builtin = figure("sliceWait", 5_000);
pub const SLICE_RETRY_EVERY: Builtin = figure("sliceRetryEvery", 60_000);
pub const ENGINE_WAIT: Builtin = figure("engineWait", 5_000);
pub const LEDGER_CHECK_EVERY: Builtin = figure("ledgerCheckEvery", 16 * MIB);

// the most of each long field of a record, in bytes as json has it: `MECH_RECORD_SIZES`
pub const RECORD_INVOKE: Builtin = figure("record.invoke", 240);
pub const RECORD_SKILL: Builtin = figure("record.skill", 256);
pub const RECORD_LEFT: Builtin = figure("record.left", 288);
pub const RECORD_TREE: Builtin = figure("record.tree", 384);
pub const RECORD_TRIGG: Builtin = figure("record.trigg", 128);
pub const RECORD_ACTOR: Builtin = figure("record.actor", 192);
pub const RECORD_OF: Builtin = figure("record.of", 128);

pub const ALL: [&Builtin; 22] = [
    &AWAY_LOOK_FIRST,
    &AWAY_LOOK_MOST,
    &STDERR_KEPT,
    &PATH_SEGMENT_SIZE,
    &SIGNAL_WAIT,
    &SETTLE_WALL,
    &SETTLE_TRIES,
    &RECORD_SIZE,
    &REFUSED_COUNT_SIZE,
    &HOOK_ROOM_WAIT,
    &SOCK_WAIT_TOLD,
    &SLICE_WAIT,
    &SLICE_RETRY_EVERY,
    &ENGINE_WAIT,
    &LEDGER_CHECK_EVERY,
    &RECORD_INVOKE,
    &RECORD_SKILL,
    &RECORD_LEFT,
    &RECORD_TREE,
    &RECORD_TRIGG,
    &RECORD_ACTOR,
    &RECORD_OF,
];
