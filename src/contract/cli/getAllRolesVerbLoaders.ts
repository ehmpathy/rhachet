import type { Command } from 'commander';

import { getCommandFromArgv } from '@src/domain.operations/roles/deltas/getCommandFromArgv';

type RolesVerbRegistrar = (input: { command: Command }) => void;

/**
 * .what = the words below `roles` that read mechs, each with a loader of its own
 */
const LOADERS: Record<string, () => Promise<RolesVerbRegistrar>> = {
  skills: async () => (await import('./invokeRolesSkills')).invokeRolesSkills,
  triggs: async () => (await import('./invokeRolesTriggs')).invokeRolesTriggs,
  mech: async () => (await import('./invokeRolesMech')).invokeRolesMech,
};

/** the words below `roles` that have no need of them */
const WORDS_BESIDE: string[] = ['link', 'init', 'boot', 'cost'];

/**
 * .what = which of the verbs below `roles` a call needs: its own alone, or each where it names none
 * .why = a boot runs at each start of a clone, and `roles cost` at each stop. neither may pay to load a
 *   report (rule.require.thinnest-import-path), while a bare `roles` has to list every verb there is
 *
 * .note = one table for both entries, node's and bun's, so neither can lack a verb the other has
 */
export const getAllRolesVerbLoaders = (input: {
  /** the args after the program's own name */
  args: string[];
}): (() => Promise<RolesVerbRegistrar>)[] => {
  const { args } = input;
  if (getCommandFromArgv({ args }) !== 'roles') return [];
  const word = getCommandFromArgv({
    args: args.slice(args.indexOf('roles') + 1),
  });
  if (word !== null && WORDS_BESIDE.includes(word)) return [];
  const loader = word === null ? undefined : LOADERS[word];
  return loader ? [loader] : Object.values(LOADERS);
};
