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
}): Command =>
  input.command
    .option('--exid <exid>', 'one event, by its name')
    .option('--status <failed>', 'each event that failed')
    .option('--for-clone <@:clone>', 'the events of one clone')
    .option('--for-tree <dir>', "another worktree's sock, by that dir");
