import { given, then, when } from 'test-fns';

import { genSampleRegistryOfPackage } from '@src/.test/assets/genSampleRoleOfPackage';
import type { Role } from '@src/domain.objects/Role';

import { findRolesWithPlainHooks } from './findRolesWithPlainHooks';

const INITS = '.agent/repo=surfschool/role=surfer/inits/claude.hooks';
const MOVE_OF_LINE = 'in a new `skills/<name>.sh`';

const CASES_SOUND = [
  'rhx tide.guard',
  './node_modules/.bin/rhx tide.guard --mode hook',
  './node_modules/.bin/rhachet run --skill tide.guard',
  "rhx tide.guard --what 'a|b'",
];

const CASES_PLAIN = [
  {
    command: `bash ${INITS}/tide.guard.sh`,
    move: 'have the hook call `rhx tide.guard`',
  },
  {
    command: `bash ${INITS}/tide.guard.sh --mode hook`,
    move: 'have the hook call `rhx tide.guard --mode hook`',
  },
  { command: `${INITS}/tide.guard.sh`, move: 'to `skills/tide.guard.sh`' },
  {
    command:
      './node_modules/.bin/rhachet run --repo surfschool --role surfer --init claude.hooks/tide.guard',
    move: 'move the init `claude.hooks/tide.guard` to `skills/tide.guard.sh`',
  },
  { command: "node -e 'process.exit(0)'", move: MOVE_OF_LINE },
  { command: 'rhx tide.guard | head -n 1', move: MOVE_OF_LINE },
  { command: `bash "$PWD/${INITS}/tide.guard.sh"`, move: MOVE_OF_LINE },
  {
    command: './node_modules/.bin/rhachet roles boot --manifest x.yml',
    move: MOVE_OF_LINE,
  },
];

/**
 * .what = what is found of a package whose one role has this
 */
const findIn = (role: Pick<Role, 'hooks' | 'mech'>) =>
  findRolesWithPlainHooks({
    registry: genSampleRegistryOfPackage({
      dir: '/nowhere',
      roles: [
        {
          slug: 'surfer',
          name: 'surfer',
          purpose: 'ride',
          readme: { uri: '/nowhere/readme.md' },
          traits: [],
          briefs: { dirs: [] },
          skills: { dirs: [] },
          ...role,
        },
      ],
    }),
  });

/**
 * .what = the same command in each of the two places a hook is declared
 */
const findInBoth = (input: { command: string }) => ({
  ofOnBrain: findIn({
    hooks: {
      onBrain: { onTool: [{ command: input.command, timeout: 'PT5S' }] },
    },
  }),
  ofTriggs: findIn({
    mech: {
      triggs: {
        hook: [
          {
            source: 'hook://brain.onStop',
            filter: null,
            invoke: input.command,
          },
        ],
      },
    },
  }),
});

describe('findRolesWithPlainHooks', () => {
  given('[case1] a call of a skill', () => {
    CASES_SOUND.forEach((command, index) =>
      when(`[t${index}] the command is \`${command}\``, () => {
        then('it passes in both places', () => {
          expect(findInBoth({ command })).toEqual({
            ofOnBrain: [],
            ofTriggs: [],
          });
        });
      }),
    );
  });

  given('[case2] any other command', () => {
    CASES_PLAIN.forEach(({ command, move }, index) =>
      when(`[t${index}] the command is \`${command}\``, () => {
        then('it is named in both places, with the move', () => {
          const { ofOnBrain, ofTriggs } = findInBoth({ command });
          expect(ofOnBrain).toHaveLength(1);
          expect(ofOnBrain[0]?.place).toEqual('hooks.onBrain.onTool[0]');
          expect(ofOnBrain[0]?.what).toContain(move);
          expect(ofTriggs).toHaveLength(1);
          expect(ofTriggs[0]?.place).toEqual(
            `mech.triggs.hook[hook://brain.onStop · ${command}]`,
          );
          expect(ofTriggs[0]?.what).toEqual(ofOnBrain[0]?.what);
        });
      }),
    );
  });
});
