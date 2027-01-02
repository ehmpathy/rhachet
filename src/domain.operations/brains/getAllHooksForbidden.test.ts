import { given, then, when } from 'test-fns';

import type { RoleHooksOnBrain } from '@src/domain.objects/RoleHooksOnBrain';
import { RoleTrigg } from '@src/domain.objects/RoleTrigg';

import { getAllHooksForbidden } from './getAllHooksForbidden';

const SURFER = { repo: 'surfschool', role: 'surfer' };

const genLeftOut = (invoke: string): RoleTrigg =>
  new RoleTrigg<'hook'>({
    repo: SURFER.repo,
    role: SURFER.role,
    kind: 'hook',
    source: 'hook://brain.onTool',
    filter: null,
    invoke,
    budget: null,
  });

const onBrain = (input: RoleHooksOnBrain): RoleHooksOnBrain => input;

describe('getAllHooksForbidden', () => {
  given('[case1] a ban on tool calls, and a hook of a role on it', () => {
    when('[t0] the hooks it leaves out are listed', () => {
      const forbidden = getAllHooksForbidden({
        bans: [
          { source: 'hook://brain.onTool', reason: 'no guards', leftOut: [] },
        ],
        roles: [
          {
            ref: SURFER,
            onBrain: onBrain({
              onTool: [{ command: 'rhx reef.guard', timeout: 'PT5S' }],
              onStop: [{ command: 'rhx tide.log', timeout: 'PT5S' }],
            }),
          },
        ],
      });

      then(
        'the one on that event is named, and the one on another is not',
        () => {
          expect(forbidden).toEqual([
            {
              source: 'hook://brain.onTool',
              reason: 'no guards',
              hooks: [{ role: SURFER, command: 'rhx reef.guard' }],
            },
          ]);
        },
      );
    });
  });

  given('[case2] a hook that a role declares in both places', () => {
    when('[t0] the hooks it leaves out are listed', () => {
      const forbidden = getAllHooksForbidden({
        bans: [
          {
            source: 'hook://brain.onTool',
            reason: 'no guards',
            leftOut: [genLeftOut('rhx reef.guard')],
          },
        ],
        roles: [
          {
            ref: SURFER,
            onBrain: onBrain({
              onTool: [{ command: 'rhx reef.guard', timeout: 'PT5S' }],
            }),
          },
        ],
      });

      then('it is named once', () => {
        expect(forbidden).toEqual([
          {
            source: 'hook://brain.onTool',
            reason: 'no guards',
            hooks: [{ role: SURFER, command: 'rhx reef.guard' }],
          },
        ]);
      });
    });
  });

  given(
    '[case3] a ban on boots, and a role whose boot hook is a roles boot',
    () => {
      when('[t0] the hooks it leaves out are listed', () => {
        const forbidden = getAllHooksForbidden({
          bans: [
            { source: 'hook://brain.onBoot', reason: 'no boots', leftOut: [] },
          ],
          roles: [
            {
              ref: SURFER,
              onBrain: onBrain({
                onBoot: [
                  {
                    command: 'npx rhachet roles boot --role surfer',
                    timeout: 'PT5S',
                  },
                  { command: 'rhx tide.hail', timeout: 'PT5S' },
                ],
              }),
            },
          ],
        });

        then(
          'the roles boot is none of them, since no sync installs it',
          () => {
            expect(forbidden).toEqual([
              {
                source: 'hook://brain.onBoot',
                reason: 'no boots',
                hooks: [{ role: SURFER, command: 'rhx tide.hail' }],
              },
            ]);
          },
        );
      });
    },
  );

  given(
    '[case4] a ban that leaves no hook out, and one of an address that is no event',
    () => {
      when('[t0] the hooks it leaves out are listed', () => {
        then('neither is in the list', () => {
          expect(
            getAllHooksForbidden({
              bans: [
                {
                  source: 'hook://brain.onTalk',
                  reason: 'no talk',
                  leftOut: [],
                },
                {
                  source: 'hook://brain.onTide',
                  reason: 'no tides',
                  leftOut: [],
                },
              ],
              roles: [
                {
                  ref: SURFER,
                  onBrain: onBrain({
                    onTool: [{ command: 'rhx reef.guard', timeout: 'PT5S' }],
                  }),
                },
                { ref: { repo: 'surfschool', role: 'diver' }, onBrain: null },
              ],
            }),
          ).toEqual([]);
        });
      });
    },
  );
});
