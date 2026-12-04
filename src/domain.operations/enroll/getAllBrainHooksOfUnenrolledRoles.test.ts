import { given, then, when } from 'test-fns';

import type { ClaudeCodeSettings } from '@src/domain.operations/brains/claudeCodeSettings';

import { getAllBrainHooksOfUnenrolledRoles } from './getAllBrainHooksOfUnenrolledRoles';

const genBrainHook = (input: { author?: string; command: string }) => ({
  type: 'command' as const,
  command: input.command,
  ...(input.author ? { author: input.author } : {}),
});

const settings: ClaudeCodeSettings = {
  hooks: {
    SessionStart: [
      {
        matcher: '*',
        hooks: [
          genBrainHook({
            author: 'repo=bhrain/role=driver',
            command: 'boot-driver',
          }),
          genBrainHook({
            author: 'repo=ehmpathy/role=mechanic',
            command: 'boot-mechanic',
          }),
          genBrainHook({ command: 'the-humans-own' }),
        ],
      },
    ],
    Stop: [
      {
        matcher: '*',
        hooks: [
          genBrainHook({
            author: 'repo=ehmpathy/role=architect-ops',
            command: 'stop',
          }),
        ],
      },
    ],
  },
};

describe('getAllBrainHooksOfUnenrolledRoles', () => {
  given('[case1] a clone enrolled without driver', () => {
    when('[t0] the settings carry a driver hook', () => {
      then(
        'the driver hook is reported, the enrolled and authorless hooks are not',
        () => {
          expect(
            getAllBrainHooksOfUnenrolledRoles({
              settings,
              roles: ['mechanic', 'architect-ops'],
              isArmedByMods: false,
            }),
          ).toEqual([
            { event: 'SessionStart', author: 'repo=bhrain/role=driver' },
          ]);
        },
      );
    });
  });

  given('[case2] a role slug that prefixes another', () => {
    when('[t0] only the shorter slug is enrolled', () => {
      then(
        'the longer slug is still reported, matched by whole segment',
        () => {
          expect(
            getAllBrainHooksOfUnenrolledRoles({
              settings,
              roles: ['driver', 'mechanic', 'architect'],
              isArmedByMods: false,
            }),
          ).toEqual([
            { event: 'Stop', author: 'repo=ehmpathy/role=architect-ops' },
          ]);
        },
      );
    });
  });

  given('[case3] settings with no hooks', () => {
    when('[t0] they are scanned', () => {
      then('naught is reported', () => {
        expect(
          getAllBrainHooksOfUnenrolledRoles({
            settings: {},
            roles: [],
            isArmedByMods: false,
          }),
        ).toEqual([]);
      });
    });
  });

  given('[case4] a role enrolled at a subject focus (wish 2)', () => {
    when('[t0] mechanic is enrolled as mechanic::flow', () => {
      then('its hooks count as enrolled — hooks follow the role', () => {
        expect(
          getAllBrainHooksOfUnenrolledRoles({
            settings,
            roles: ['mechanic::flow', 'driver', 'architect-ops'],
            isArmedByMods: false,
          }),
        ).toEqual([]);
      });
    });
  });

  given('[case5] the stop sweep, carried by the `.this` role `any`', () => {
    const settingsSweep: ClaudeCodeSettings = {
      hooks: {
        Stop: [
          {
            matcher: '*',
            hooks: [
              {
                type: 'command',
                command:
                  './node_modules/.bin/rhachet roles cost --all --when hook.onStop',
                author: 'repo=.this/role=any',
              },
            ],
          },
        ],
      },
    };

    when('[t0] a mod arms it, and the clone holds no `.this` role', () => {
      then('🔴 it is no leak: the sweep rides every actor', () => {
        expect(
          getAllBrainHooksOfUnenrolledRoles({
            settings: settingsSweep,
            roles: ['surfer'],
            isArmedByMods: true,
          }),
        ).toEqual([]);
      });
    });

    when(
      '[t1] only a budget arms it, and the clone holds no `.this` role',
      () => {
        then('it is reported, as any foreign role hook', () => {
          expect(
            getAllBrainHooksOfUnenrolledRoles({
              settings: settingsSweep,
              roles: ['surfer'],
              isArmedByMods: false,
            }),
          ).toEqual([{ event: 'Stop', author: 'repo=.this/role=any' }]);
        });
      },
    );
  });
});
