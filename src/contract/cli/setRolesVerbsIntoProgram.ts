import type { Command } from 'commander';

import { getAllRolesVerbLoaders } from './getAllRolesVerbLoaders';

/**
 * .what = adds the verbs a call needs below its `roles` command, once that command is there
 * .why = both entries, node's and bun's, add them in the one way
 */
export const setRolesVerbsIntoProgram = async (input: {
  program: Command;
  args: string[];
}): Promise<void> => {
  const { program, args } = input;
  const command = program.commands.find((one) => one.name() === 'roles');
  if (!command) return;
  for (const load of getAllRolesVerbLoaders({ args }))
    (await load())({ command });
};
