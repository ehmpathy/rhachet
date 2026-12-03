import { getError, given, then, useBeforeAll, when } from 'test-fns';
import { getUuid } from 'uuid-fns';

import { genSampleBrainAuthSceneParked } from '@src/.test/assets/genSampleBrainAuthSceneParked';
import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';
import { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { getOneBrainAuthHolder } from '@src/domain.operations/brain/auth/account/holder/getOneBrainAuthHolder';
import { setBrainAuthHolder } from '@src/domain.operations/brain/auth/account/holder/setBrainAuthHolder';
import { getOneBrainAuthAccountRecord } from '@src/domain.operations/brain/auth/account/record/getOneBrainAuthAccountRecord';

import { delBrainAuthAccount } from './delBrainAuthAccount';
import { delBrainAuthHolder } from './holder/delBrainAuthHolder';

/**
 * .mock = a spy that wraps the real holder delete, so one case can fault a single sweep
 * .why = a permission fault on one copy cannot be staged portably in a temp home
 * .real = every other call runs the real delete
 */
jest.mock('./holder/delBrainAuthHolder', () => ({
  delBrainAuthHolder: jest.fn(
    jest.requireActual('./holder/delBrainAuthHolder').delBrainAuthHolder,
  ),
}));
const spyDelHolder = jest.mocked(delBrainAuthHolder);

const grove = new BrainAuthScope({ kind: 'grove', ref: null });
const reviewer = new BrainAuthScope({ kind: 'clone', ref: 'reviewer' });

describe('delBrainAuthAccount', () => {
  given(
    '[case1] c@ parked at no scope; a@ parked and at the grove and @:reviewer (case=12)',
    () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSampleBrainAuthSceneParked({
          slug: 'del-account',
          emails: ['a@example.com', 'c@example.com'],
        });
        await parked.use({ email: 'a@example.com', scope: grove });
        await parked.use({ email: 'a@example.com', scope: reviewer });
        return parked;
      });
      const del = (args: { email: string; mode: 'plan' | 'apply' }) =>
        delBrainAuthAccount(
          {
            owner: null,
            home: scene.home,
            brain: 'claude',
            cwd: scene.home,
            ...args,
          },
          scene.mocked.context,
        );
      const isRecorded = (email: string) =>
        getOneBrainAuthAccountRecord({
          home: scene.home,
          brain: 'claude',
          email,
        }) !== null;

      when('[t0] c@ is planned for del', () => {
        const result = useBeforeAll(async () => ({
          planned: await del({ email: 'c@example.com', mode: 'plan' }),
        }));

        then('the plan names the keyrack and the record', () => {
          expect(result.planned).toEqual({
            email: 'c@example.com',
            outcome: 'planned',
            forgets: ['keyrack', 'record'],
            sweeps: [],
          });
        });

        then('naught is written: c@ is still parked and recorded', () => {
          expect(scene.mocked.keyrack.has('c@example.com')).toEqual(true);
          expect(isRecorded('c@example.com')).toEqual(true);
        });
      });

      when('[t1] c@ is deleted with apply', () => {
        const result = useBeforeAll(async () => ({
          forgotten: await del({ email: 'c@example.com', mode: 'apply' }),
        }));

        then(
          'the account is forgotten: absent from the keyrack and its record gone',
          () => {
            expect(result.forgotten.outcome).toEqual('forgotten');
            expect(scene.mocked.keyrack.has('c@example.com')).toEqual(false);
            expect(isRecorded('c@example.com')).toEqual(false);
          },
        );

        then('a@ is untouched', () => {
          expect(scene.mocked.keyrack.has('a@example.com')).toEqual(true);
        });
      });

      when('[t2] a@, in use at two scopes, is deleted with apply', () => {
        then(
          'it refuses, names both scopes, and leaves a@ untouched',
          async () => {
            const error = await getError(
              del({ email: 'a@example.com', mode: 'apply' }),
            );
            expect(error.constructor.name).toEqual('ConstraintError');
            expect(error.message).toContain('account in use');
            expect(error.message).toContain('grove');
            expect(error.message).toContain('clone @:reviewer');
            expect(error.message).toContain(
              'rhx brains auth use --account <another>',
            );
            expect(scene.mocked.keyrack.has('a@example.com')).toEqual(true);
            expect(isRecorded('a@example.com')).toEqual(true);
          },
        );
      });

      when('[t3] z@, never parked, is deleted with apply', () => {
        const result = useBeforeAll(async () => ({
          absent: await del({ email: 'z@example.com', mode: 'apply' }),
        }));

        then('it reads absent, with naught to forget', () => {
          expect(result.absent).toEqual({
            email: 'z@example.com',
            outcome: 'absent',
            forgets: [],
            sweeps: [],
          });
        });
      });
    },
  );

  given(
    '[case2] a@ parked, with a copy at a gone checkout; b@ parked, held by a dead clone (case=13)',
    () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSampleBrainAuthSceneParked({
          slug: 'del-account-stale',
          emails: ['a@example.com', 'b@example.com'],
        });

        // a copy of a@ at a checkout no longer on disk
        const gone = new BrainAuthScope({
          kind: 'tree',
          ref: `${parked.home}/gone-checkout`,
        });
        setBrainAuthHolder({
          home: parked.home,
          brain: 'claude',
          holder: new BrainAuthHolder({
            scope: gone,
            email: 'a@example.com',
            token: 'placeholder',
          }),
        });

        // a copy of b@ at @:driver3, whose clone in this repo is dead
        await genSampleCloneOndisk({
          repoPath: parked.home,
          serial: getUuid(),
          slug: 'driver3',
          socketEligible: true,
        });
        await parked.use({
          email: 'b@example.com',
          scope: new BrainAuthScope({ kind: 'clone', ref: 'driver3' }),
        });
        return { ...parked, gone };
      });
      const del = (args: { email: string; mode: 'plan' | 'apply' }) =>
        delBrainAuthAccount(
          {
            owner: null,
            home: scene.home,
            brain: 'claude',
            cwd: scene.home,
            ...args,
          },
          scene.mocked.context,
        );

      when('[t0] a@ is planned for del', () => {
        const result = useBeforeAll(async () => ({
          planned: await del({ email: 'a@example.com', mode: 'plan' }),
        }));

        then(
          'the gone checkout does not refuse; its copy is named to sweep',
          () => {
            expect(result.planned.outcome).toEqual('planned');
            expect(result.planned.sweeps).toEqual([scene.gone]);
          },
        );

        then('naught is written: the copy is still there', () => {
          expect(
            getOneBrainAuthHolder({
              home: scene.home,
              brain: 'claude',
              scope: scene.gone,
            }),
          ).not.toBeNull();
        });
      });

      when('[t1] a@ is deleted with apply', () => {
        const result = useBeforeAll(async () => ({
          forgotten: await del({ email: 'a@example.com', mode: 'apply' }),
        }));

        then(
          'the account and the copy at the gone checkout are both forgotten',
          () => {
            expect(result.forgotten.outcome).toEqual('forgotten');
            expect(scene.mocked.keyrack.has('a@example.com')).toEqual(false);
            expect(
              getOneBrainAuthHolder({
                home: scene.home,
                brain: 'claude',
                scope: scene.gone,
              }),
            ).toBeNull();
          },
        );
      });

      when('[t2] b@, held only by a dead clone, is deleted with apply', () => {
        then(
          'it refuses, marks the dead clone, and names the prune',
          async () => {
            const error = await getError(
              del({ email: 'b@example.com', mode: 'apply' }),
            );
            expect(error.message).toContain('account in use');
            expect(error.message).toContain('clone @:driver3 (dead)');
            expect(error.message).toContain('rhx clone prune --mode apply');
            expect(scene.mocked.keyrack.has('b@example.com')).toEqual(true);
          },
        );
      });
    },
  );

  given(
    '[case3] a@ parked with a copy at a gone checkout; the read after must catch what the apply left',
    () => {
      const sceneOf = async (slug: string) => {
        const parked = await genSampleBrainAuthSceneParked({
          slug,
          emails: ['a@example.com'],
        });
        const gone = new BrainAuthScope({
          kind: 'tree',
          ref: `${parked.home}/gone-checkout`,
        });
        setBrainAuthHolder({
          home: parked.home,
          brain: 'claude',
          holder: new BrainAuthHolder({
            scope: gone,
            email: 'a@example.com',
            token: 'placeholder',
          }),
        });
        return { ...parked, gone };
      };

      when('[t0] the sweep of the copy faults', () => {
        const result = useBeforeAll(async () => {
          const scene = await sceneOf('del-account-sweep-fault');
          spyDelHolder.mockImplementationOnce(() => {
            // the shape a real unlink throws: a message and an errno code
            throw Object.assign(new Error('EACCES: permission denied'), {
              code: 'EACCES',
            });
          });
          const error = await getError(
            delBrainAuthAccount(
              {
                owner: null,
                home: scene.home,
                brain: 'claude',
                cwd: scene.home,
                email: 'a@example.com',
                mode: 'apply',
              },
              scene.mocked.context,
            ),
          );
          return { scene, error };
        });

        then('it fails loud, and names the copy left and its fault', () => {
          expect(result.error.message).toContain(
            'a scope still holds the account after del',
          );
          expect(result.error.message).toContain('gone-checkout');
          expect(result.error.message).toContain('EACCES');
        });

        then('the keyrack token is still forgotten', () => {
          expect(result.scene.mocked.keyrack.has('a@example.com')).toEqual(
            false,
          );
        });
      });

      when('[t1] a use writes a grove copy while the del runs', () => {
        const result = useBeforeAll(async () => {
          const scene = await sceneOf('del-account-raced-use');
          const contextRaced = {
            ...scene.mocked.context,
            delSlotToken: async (args: {
              owner: string | null;
              email: string;
            }) => {
              setBrainAuthHolder({
                home: scene.home,
                brain: 'claude',
                holder: new BrainAuthHolder({
                  scope: grove,
                  email: 'a@example.com',
                  token: 'placeholder',
                }),
              });
              return scene.mocked.context.delSlotToken(args);
            },
          };
          const error = await getError(
            delBrainAuthAccount(
              {
                owner: null,
                home: scene.home,
                brain: 'claude',
                cwd: scene.home,
                email: 'a@example.com',
                mode: 'apply',
              },
              contextRaced,
            ),
          );
          return { error };
        });

        then(
          'it fails loud and names the grove, never reports forgotten',
          () => {
            expect(result.error.message).toContain(
              'a scope still holds the account after del',
            );
            expect(result.error.message).toContain('grove');
          },
        );
      });
    },
  );
});
