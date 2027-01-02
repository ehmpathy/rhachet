import type { IsoDuration } from 'iso-time';

import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import { asRoleRefOfSlashed } from '@src/domain.operations/mech/address/asRoleRefOfSlashed';
import { asMechLineFields } from '@src/domain.operations/mech/text/asMechLineFields';

import type { MechUnwatchedCause } from './asMechUnwatchedText';
import type { MechGateTrigg } from './gate/asMechGateArgs';

/**
 * .what = one job that a settler is given
 *
 * .note = `invocation`: pay all that is owed of that one. `ledger`: the day's file is new, or grew by one
 *   more part, so see that the ledger is within its size. `kills`: a keeper's box broke a limit since it was last
 *   read, or is to be shut and isn't. `unwatched`: a hook that ran with no gate, so no one but its dispatcher
 *   knows of it. `awake`: at each of these widths a place is free by now, or an invocation is over, and a sock's
 *   event waits there for that
 */
export type MechSettleJob =
  | { kind: 'invocation'; slug: string }
  | { kind: 'ledger' }
  | { kind: 'kills'; skill: string }
  | { kind: 'awake'; widths: string[] }
  | {
      kind: 'unwatched';
      skill: string;
      trigg: Extract<MechGateTrigg, { kind: 'hook' }>;
      clone: string | null;
      cause: MechUnwatchedCause;
      outcome: MechInvocationOutcome;
      wall: IsoDuration;
    };

/** a name of ours: 8 of the boot's own name, ns since boot, and the gate's pid. so it leads to no other dir */
const SLUG = /^[0-9a-f]{8}-\d+-\d+$/;

const KINDS: MechSettleJob['kind'][] = [
  'invocation',
  'ledger',
  'kills',
  'awake',
  'unwatched',
];

const CAUSES: MechUnwatchedCause[] = [
  'arch',
  'absent',
  'foreign',
  'silent',
  'flags',
  'no-node',
  'no-runtime-dir',
  'no-start',
];

/**
 * .what = a settler's stdin → its jobs, one per line, a word first; and each line that is none
 * .why = the gate has one start of bun to spend, so all that is owed goes in at once (F306)
 *
 * .note = `unread` has a word of ours and no sound fields, so whoever wrote it and this differ. `unknown` has a
 *   word that isn't ours: a newer gate's. neither keeps another job back
 * .note = the gate and the dispatcher write these lines. all three are judged by
 *   `src/.test/assets/mech/settleJobs.tsv`
 */
export const asMechSettleJobs = (input: {
  text: string;
}): {
  jobs: MechSettleJob[];
  unread: { kind: MechSettleJob['kind']; line: string }[];
  unknown: string[];
} => {
  const jobs: MechSettleJob[] = [];
  const unread: { kind: MechSettleJob['kind']; line: string }[] = [];
  const unknown: string[] = [];
  for (const line of input.text.split('\n')) {
    if (line === '') continue;
    const [word] = asMechLineFields({ line });
    const kind = KINDS.find((one) => one === word);
    if (!kind) {
      unknown.push(line);
      continue;
    }
    const job = asJobOrNull({ line });
    if (job) jobs.push(job);
    if (!job) unread.push({ kind, line });
  }
  return { jobs, unread, unknown };
};

const asJobOrNull = (input: { line: string }): MechSettleJob | null => {
  const [word = '', ...fields] = asMechLineFields(input);
  const [first = ''] = fields;
  if (word === 'invocation' && SLUG.test(first))
    return { kind: 'invocation', slug: first };
  if (word === 'ledger') return { kind: 'ledger' };
  if (word === 'kills' && first.startsWith('skill://'))
    return { kind: 'kills', skill: first };
  if (word === 'awake' && first !== '')
    return { kind: 'awake', widths: fields };
  if (word === 'unwatched') return asUnwatchedOrNull({ fields });
  return null;
};

/**
 * .what = `<skill> <trigg> <invoke> <role> <clone> <cause> <exit> <wall in ms>`, as `gates.sh` writes it
 *
 * .note = a clone of none is an empty field. an exit is a number, or `timedout`
 */
const asUnwatchedOrNull = (input: {
  fields: string[];
}): MechSettleJob | null => {
  const [
    skill = '',
    trigg = '',
    invoke = '',
    slashed = '',
    clone = '',
    word = '',
    exit = '',
    wall = '',
  ] = input.fields;
  const role = asRoleRefOfSlashed({ slashed });
  const cause = CAUSES.find((one) => one === word);
  const event = /^hook:\/\/(.+)$/.exec(trigg)?.[1];
  const isSound = /^(\d+|timedout)$/.test(exit) && /^\d+$/.test(wall);
  if (!skill || !event || !role || !cause || !isSound) return null;
  return {
    kind: 'unwatched',
    skill,
    trigg: {
      kind: 'hook',
      address: `hook://${event}`,
      invoke,
      role,
      hook: 'guard',
      timeout: null,
      within: null,
      dir: null,
    },
    clone: clone || null,
    cause,
    outcome:
      exit === 'timedout'
        ? { watch: 'unwatched', how: 'timedout' }
        : {
            watch: 'unwatched',
            how: 'ended',
            exit: Number(exit),
            loss: null,
          },
    wall: `PT${Number(wall) / 1000}S` as const,
  };
};
