import type { Command } from 'commander';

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
 * .what = adds those flags to a verb
 * .why = `get`, `set`, and `del` each read them alike, in the short form and the long
 */
export const setMechSockEventFlagsInto = (input: {
  command: Command;

  /** the one flag that `--exid` and `--status` go with, where the verb has such a one */
  pickWith?: string;
}): Command =>
  input.command
    .option(
      '--exid <exid>',
      asPickText({ ...input, about: 'one event, by its name' }),
    )
    .option(
      '--status <failed>',
      asPickText({ ...input, about: 'each event that failed' }),
    )
    .option('--for-clone <@:clone>', 'the events of one clone')
    .option('--for-tree <dir>', "another worktree's sock, by that dir");

const asPickText = (input: { about: string; pickWith?: string }): string =>
  input.pickWith ? `with ${input.pickWith}, ${input.about}` : input.about;
