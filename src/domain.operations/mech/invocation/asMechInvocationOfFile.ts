import type { IsoDuration } from 'iso-time';

import { asMechLedgerRecordOfLine } from '@src/access/daos/daoMechLedger/asMechLedgerRecordOfLine';
import {
  MECH_BUDGET_FROMS,
  MECH_BUDGET_KEYS_LISTED,
  type MechBudgetFrom,
  type MechBudgetKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import { asMechLineFields } from '@src/domain.operations/mech/text/asMechLineFields';

/**
 * .what = a process that an invocation left, as its gate read it before it ended it
 *
 * .note = its whole command is for the person who called, and goes on no record
 */
export interface MechProcLeft {
  pid: number;
  command: string;

  /** `unix <path>`, or `port <n>` */
  listens: string[];
}

/**
 * .what = how far along an invocation is
 *
 * .note = `unbegun`: its gate never said that it began, so its invoker runs it with no gate
 */
export type MechInvocationStage = 'unbegun' | 'at-work' | 'on-way-out' | 'over';

/**
 * .what = all that an invocation's file tells
 */
export interface MechInvocationOfFile {
  slug: string;
  skill: string;
  trigg: string;
  invoke: string;
  trigg8: string | null;
  clone: string | null;
  actor: string | null;

  /**
   * .what = when its gate had it, as how long this box had been up, as `/proc/uptime` counts
   * .note = a span and no stamp: the box's clock may be set anew, and two within one ms still have an order
   * .note = a shape and no iso words, since those take no count below 0, as a test that ages one past the boot needs
   */
  born: IsoDuration;

  /** whether a key it breaks strikes: an event's invocation may be tried again */
  strikes: 'yes' | 'no';

  /** whether any budget reaches it. one that none does is watched, and naught of it is ended */
  reach: 'reached' | 'unreached';
  stage: MechInvocationStage;

  /** what binds it, in the count of its key: ms, bytes, tasks, or thousandths of a core */
  limits: Partial<
    Record<MechBudgetKey, { count: number; from: MechBudgetFrom }>
  >;

  /** whether a budget gave it a `time.wall` as it began. an init may give, or change, that of one that lacked it */
  wallAtStart: 'given' | 'lacked';
  places: { whose: string; n: number | null }[];

  /** how it ended, or `refused`, and the cause where that has one */
  verdict: { how: string; cause: string | null } | null;

  /**
   * .what = each key that did not bind it, and why: this box could not keep it, or it is in the fence of its
   *   invoker, whose writes its own are
   */
  unkept: { key: MechBudgetKey; by: 'box' | 'fence' }[];

  /** by name; the first that a name was given stands */
  figures: Record<string, number>;
  left: string[];
  procs: MechProcLeft[];

  /** each process that a keeper left up with no box around it */
  outside: { pid: number; brief: string }[];

  /** whether its box was shut with it in there, by an order and for no breach */
  box: 'as-it-was' | 'shut';

  /** its line for the ledger, where a settler is to write that */
  record: MechInvocationRecord | null;

  /** how often a settler was tried */
  settles: number;
}

/**
 * .what = the text of an invocation's file (contract 20) → what it tells; null where it names no invocation
 * .why = the gate writes it as it goes, so that whoever outlives the gate can still say how it ended, and
 *   strike for it (`[i008]`)
 *
 * .note = `life.rs` reads it too, and one text judges the two
 * .note = a word it doesn't know is a newer gate's, and is passed over. a last line with no end was cut
 *   short by a crash, and is no line
 */
export const asMechInvocationOfFile = (input: {
  text: string;
}): MechInvocationOfFile | null => {
  const lines = input.text.split('\n').slice(0, -1);
  const all = Array.from(lines, (line) => asMechLineFields({ line }));
  const of = (word: string): string[][] =>
    all.filter(([first]) => first === word);
  const [birth] = of('invocation');
  if (!birth) return null;
  const at = (place: number): string => birth[place] ?? '';
  const end = all
    .filter(([word]) => word === 'verdict' || word === 'refused')
    .at(-1);

  // the last value of a key counts: an init may have given it a wall since
  const limits: MechInvocationOfFile['limits'] = {};
  for (const [, name, count, layer] of of('value')) {
    const key = MECH_BUDGET_KEYS_LISTED.find((one) => one === name);
    const from = MECH_BUDGET_FROMS.find((one) => one === layer);
    const read = asCountOrNull(count);
    if (!key) continue;
    if (read === null || !from) {
      delete limits[key];
      continue;
    }
    limits[key] = { count: read, from };
  }

  // its own budget is written before it begins, and an init's only since
  const beganAt = all.findIndex(([word]) => word === 'began');
  const ofStart = beganAt < 0 ? all : all.slice(0, beganAt);
  const wallAtStart = ofStart.some(
    ([word, name]) => word === 'value' && name === 'time.wall',
  )
    ? 'given'
    : 'lacked';

  const figures: Record<string, number> = {};
  for (const [, name = '', count] of of('figure')) {
    const read = asCountOrNull(count);
    if (read !== null && !(name in figures)) figures[name] = read;
  }

  const [, line = ''] = of('record').at(-1) ?? [];
  const record = asMechLedgerRecordOfLine({ line });
  return {
    slug: at(1),
    skill: at(2),
    trigg: at(3),
    invoke: at(4),
    trigg8: asTextOrNull(at(5)),
    clone: asTextOrNull(at(6)),
    actor: asTextOrNull(at(7)),
    born: { milliseconds: Number(at(8)) / 1e6 },
    strikes: at(10) === 'no' ? 'no' : 'yes',
    reach: of('unreached').length > 0 ? 'unreached' : 'reached',
    stage:
      of('over').length > 0
        ? 'over'
        : end
          ? 'on-way-out'
          : of('began').length > 0
            ? 'at-work'
            : 'unbegun',
    limits,
    wallAtStart,
    places: of('place').flatMap(([, whose = '', n]) => [
      { whose, n: asCountOrNull(n) },
    ]),
    verdict: end ? asVerdict({ fields: end }) : null,
    unkept: of('unkept').flatMap(([, name, by]) => {
      const key = MECH_BUDGET_KEYS_LISTED.find((one) => one === name);
      return key ? [{ key, by: by === 'fence' ? 'fence' : 'box' }] : [];
    }),
    figures,
    left: of('left').flatMap(([, brief = '']) => [brief]),
    procs: of('proc').flatMap(([, pid, , command = '', ...listens]) => [
      { pid: Number(pid), command, listens },
    ]),
    outside: of('outside').flatMap(([, pid, brief = '']) => [
      { pid: Number(pid), brief },
    ]),
    box: of('shut').length > 0 ? 'shut' : 'as-it-was',
    record: record?.kind === 'invocation' ? record : null,
    settles: of('settle').length,
  };
};

const asVerdict = (input: {
  fields: string[];
}): { how: string; cause: string | null } => {
  const [word = '', first = '', second = '-'] = input.fields;
  return word === 'refused'
    ? { how: 'refused', cause: asTextOrNull(first) }
    : { how: first, cause: asTextOrNull(second) };
};

const asTextOrNull = (text: string): string | null =>
  text === '-' ? null : text;

const asCountOrNull = (text: string | undefined): number | null =>
  text !== undefined && /^\d+$/.test(text) ? Number(text) : null;
