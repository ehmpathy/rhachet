import { Command } from 'commander';

import { getAllRolesVerbLoaders } from './getAllRolesVerbLoaders';

const getAllWords = async (args: string[]): Promise<string[]> => {
  const command = new Command('roles');
  for (const load of getAllRolesVerbLoaders({ args }))
    (await load())({ command });
  return Array.from(command.commands, (one) => one.name());
};

const TEST_CASES = [
  {
    description: 'a verb loads its own alone',
    given: ['roles', 'mech', 'cost', '--role', 'mechanic'],
    expect: ['mech'],
  },
  {
    description: 'a boot loads none of them',
    given: ['roles', 'boot', '--role', 'mechanic'],
    expect: [],
  },
  {
    description: 'a cost loads none of them',
    given: ['roles', 'cost', '--all'],
    expect: [],
  },
  {
    description: 'a bare group loads each, so its help lists them',
    given: ['roles', '--help'],
    expect: ['skills', 'triggs', 'mech'],
  },
  {
    description: 'an unknown word loads each, so its refusal can name them',
    given: ['roles', 'tides'],
    expect: ['skills', 'triggs', 'mech'],
  },
  {
    description: 'another command loads none',
    given: ['enroll', 'claude', '--roles', 'mech'],
    expect: [],
  },
  {
    description: 'a global flag ahead of it is passed over',
    given: ['-c', 'rhachet.use.ts', 'roles', 'triggs', 'get'],
    expect: ['triggs'],
  },
];

describe('getAllRolesVerbLoaders', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, async () => {
      expect(await getAllWords(thisCase.given)).toEqual(thisCase.expect);
    });
});
