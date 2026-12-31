import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import { asTriggOfAddress } from '@src/domain.operations/mech/address/asTriggOfAddress';
import { asMechSockAddress } from '@src/domain.operations/mech/triggs/socks/asMechSockAddress';
import type { MechSockEventsPick } from '@src/domain.operations/mech/triggs/socks/getAllMechSockExidsPicked';

import { asCloneSerialOfFlag } from './asMechPickOfFlags';

/**
 * .what = the flags that say which events of a sock are meant: whose, and which
 */
export interface MechSockEventFlags {
  forTree?: string;
  forClone?: string;
  exid?: string;
  status?: string;
}

/**
 * .what = adds them to a verb: `get`, `set`, and `del` each read them alike, in the short form and the long
 */
export const setMechSockEventFlagsInto = (input: {
  command: Command;
}): Command =>
  input.command
    .option('--exid <exid>', 'one event, by its name')
    .option('--status <failed>', 'each event that failed')
    .option('--for-clone <@:clone>', 'the events of one clone')
    .option('--for-tree <dir>', "another worktree's sock, by that dir");

/**
 * .what = the address that `set` and `del` take: a sock's, and no other
 * .why = a tick is set by the clock, and a hook by the brain, so no one sends either
 */
export const asMechSockOfWord = (input: {
  raw: string;
}): MechSockRecipientRef['trigg'] => {
  const { raw } = input;
  const { lack } = asTriggOfAddress({ address: raw });
  const trigg = asMechSockAddress({ address: raw });
  if (trigg && lack === null) return trigg;
  throw new ConstraintError(
    trigg && lack
      ? lack
      : `'${raw}' is no sock's address, and this takes no other`,
    { hint: 'see each one here with: rhx roles triggs socks get' },
  );
};

/**
 * .what = whose events are meant: one clone's, or the worktree's own where no clone is named
 */
export const asMechSockRecipientOfFlag = (
  input: { trigg: MechSockRecipientRef['trigg']; flags: MechSockEventFlags },
  context: { gitroot: string },
): MechSockRecipientRef => ({
  trigg: input.trigg,
  clone: asCloneSerialOfFlag(
    { flag: '--for-clone', raw: input.flags.forClone },
    context,
  ),
});

/**
 * .what = `--status failed`; null where it was left out
 *
 * .note = it takes no other: a `kept` event is owed already, and one that `served` is done
 */
export const asMechSockEventStatusOfFlag = (input: {
  raw: string | undefined;
}): 'failed' | null => {
  const { raw } = input;
  if (raw === undefined) return null;
  if (raw === 'failed') return raw;
  throw new ConstraintError(`--status takes failed alone, and not "${raw}"`, {
    hint: 'use --status failed, or --exid <exid> for one event',
  });
};

/**
 * .what = which events an act is on: one by `--exid`, or each that failed; never all, by a flag left out
 */
export const asMechSockEventsPickOfFlags = (input: {
  flags: MechSockEventFlags;
}): MechSockEventsPick => {
  const { exid } = input.flags;
  const status = asMechSockEventStatusOfFlag({ raw: input.flags.status });
  if (exid !== undefined && status === null) return { by: 'exid', exid };
  if (exid === undefined && status !== null) return { by: 'status', status };
  throw new ConstraintError(
    exid === undefined
      ? 'which events are meant?'
      : '--exid and --status are two ways to say which events are meant',
    {
      hint: 'use --exid <exid> for one, or --status failed for each that failed',
    },
  );
};
