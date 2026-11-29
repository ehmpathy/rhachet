import { DomainLiteral } from 'domain-objects';
import type { IsoDuration } from 'iso-time';

import type { BrainHookEvent } from './BrainHookEvent';

/**
 * .what = the section of a mech.yml a line sits under
 *
 * - `hook`   = a role hook; the dispatcher runs it only while its line is here
 * - `cron`   = a timed run, named by its `timer:`
 * - `daemon` = a long-lived loop, named by its `unit:` or `run:`
 * - `skill`  = a price on a skill (or a glob of skills); registers naught
 */
export type MechLineKind = 'hook' | 'cron' | 'daemon' | 'skill';

/**
 * .what = the moment a hook line fires on, in rhachet's brain event words
 * .why = a role file stays brain-portable; the brain adapter turns the event into its own
 *
 * .note = `matcher` reads `*` where the line names none
 */
export interface MechLineMoment {
  event: BrainHookEvent;
  when: 'before' | 'after';
  matcher: string;
}

/**
 * .what = the price a line declares for one run
 *
 * .note = each bound is a whole number; null where the line declares none
 * .note = `pute.cpu` is cpu ms (user + sys, children too); `pute.ram` is peak kib;
 *   `time.wall` is wall ms; `toke` is tokens a run forces into context;
 *   `pute.cpuPerMinute` is cpu ms per wall minute, a daemon's bound
 */
export interface MechLineCost {
  pute: {
    cpu: number | null;
    reads: number | null;
    ram: number | null;
    spawns: number | null;
    cpuPerMinute: number | null;
  };
  time: { wall: number | null };
  toke: number | null;
}

/**
 * .what = one line of a role's mech.yml: the price and shape of one mech
 * .why = one parser reads every mech.yml into this shape, so `init --hooks`, the
 *   dispatcher's compiled record, and the cost verbs read one truth
 *
 * .note = `sourceLine` is the 1-based line of its name in the file, so a later
 *   refusal still names `file:line`
 * .note = `parent` names the line that runs and measures this one (`in:`); such a
 *   line has no `run:`, no `on:`, and renders no rule
 * .note = `fits` is a regex over the raw hook payload: the dispatcher skips the
 *   rule, with no process, on a payload it does not fit
 * .note = `deny` is a fixed refusal: the dispatcher blocks every call the matcher
 *   fits and runs naught
 * .note = `front` names the run the line had before its swap, so a manifest not yet
 *   rewritten still finds its line
 * .note = `breach.window` and `timeout` are durations, `{ seconds }`; `timeout` is null where
 *   the line declares none
 */
export interface MechLine {
  name: string;
  kind: MechLineKind;
  sourceLine: number;
  on: MechLineMoment | null;
  run: string | null;
  timeout: IsoDuration | null;
  cost: MechLineCost;
  delegate: { cpu: number | null; wall: number | null } | null;
  breach: { runs: number; window: { seconds: number } };
  status: string | null;
  why: string | null;
  replaces: string[];
  safety: boolean;
  drop: boolean;
  fits: string | null;
  deny: string | null;
  front: string | null;
  parent: string | null;
  unit: string | null;
  timer: string | null;
}

export class MechLine extends DomainLiteral<MechLine> implements MechLine {}
