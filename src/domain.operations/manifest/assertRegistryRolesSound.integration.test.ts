import { ConstraintError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import {
  genSampleRegistryOfPackage,
  genSampleRoleOfPackage,
} from '@src/.test/assets/genSampleRoleOfPackage';

import { assertRegistryRolesSound } from './assertRegistryRolesSound';

const BASH = '#!/usr/bin/env bash\n';
const BOOT = 'budget:\n  tokens: 5000\nskills:\n  say: []\n';
const EVERY_HOUR = 'rhx get cron://PT1H --output echo';
const rhachet = { version: '1.0.0' };

describe('assertRegistryRolesSound (integration)', () => {
  given('[case1] a package whose roles are sound', () => {
    when('[t0] it is asked', () => {
      then(
        'naught is said, an `rhx` call under `hooks.onBrain` among it',
        () => {
          const dir = genTempDir({ slug: 'roles-sound' });
          const role = genSampleRoleOfPackage({
            dir,
            slug: 'surfer',
            files: { 'skills/tide.guard.sh': BASH, 'boot.yml': BOOT },
            role: {
              hooks: {
                onBrain: {
                  onTool: [{ command: 'rhx tide.guard', timeout: 'PT5S' }],
                },
              },
              mech: {
                budget: { per: { default: { time: { wall: 'PT5S' } } } },
              },
            },
          });
          assertRegistryRolesSound({
            registry: genSampleRegistryOfPackage({ dir, roles: [role] }),
            rhachet,
          });
        },
      );
    });
  });

  given(
    '[case2] a package with eleven faults in three of its four roles',
    () => {
      when('[t0] it is asked', () => {
        const dir = genTempDir({ slug: 'roles-eleven-faults' });
        const registry = genSampleRegistryOfPackage({
          dir,
          roles: [
            genSampleRoleOfPackage({
              dir,
              slug: 'surfer',
              files: {
                'skills/tide.guard.sh': BASH,
                'briefs/tide.md': '# t\n',
              },
              role: {
                hooks: {
                  onBrain: {
                    onTool: [
                      {
                        command:
                          'bash .agent/repo=surfschool/role=surfer/inits/wax.sh',
                        timeout: 'PT5S',
                      },
                    ],
                    onStop: [{ command: "node -e '0'", timeout: 'PT5S' }],
                  },
                },
              },
            }),
            genSampleRoleOfPackage({
              dir,
              slug: 'coach',
              files: {
                'skills/say.hello.sh': BASH,
                'boot.yml': 'always:\n  briefs:\n    say: []\n',
              },
              role: {
                mech: {
                  budget: { per: { default: { time: { wall: 'PT2M' } } } },
                  skills: {
                    'say.helo': { budget: { time: { wall: 'PT1M' } } },
                    'say.hello': { keeper: { reason: '' } },
                  },
                  triggs: {
                    hook: [
                      {
                        source: 'hook://brain.onTool',
                        filter: { what: 'Write(', when: null },
                        invoke: 'rhx say.hello',
                      },
                      {
                        source: 'hook://brain.onStop',
                        filter: null,
                        invoke: 'rhachet run --init say.hello',
                      },
                    ],
                  },
                },
              },
            }),
            genSampleRoleOfPackage({
              dir,
              slug: 'scholar',
              files: {},
              role: {},
            }),
            genSampleRoleOfPackage({
              dir,
              slug: 'lifeguard',
              files: {},
              role: {
                mech: {
                  budget: { per: { default: { time: { wall: 'PT2M' } } } },
                  triggs: {
                    cron: [{ source: EVERY_HOUR, invoke: 'rhx reef.count' }],
                  },
                },
              },
            }),
          ],
        });

        then('all eleven are named at once, by role and by place', async () => {
          const error = await getError(async () =>
            assertRegistryRolesSound({ registry, rhachet }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('11 faults in 3 roles');
          expect(error.message).not.toContain('scholar');
          expect(error.message).toMatchSnapshot();
        });
      });
    },
  );
});
