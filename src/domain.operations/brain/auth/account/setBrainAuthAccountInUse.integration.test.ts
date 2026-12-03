import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp } from 'iso-time';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { genSampleBrainAuthSceneParked as genSceneParked } from '@src/.test/assets/genSampleBrainAuthSceneParked';
import { genSampleBrainAuthUsageWindow } from '@src/.test/assets/genSampleBrainAuthUsageWindow';
import { BrainAuthAccountRecord } from '@src/domain.objects/BrainAuthAccountRecord';
import { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { getAllBrainAuthHolders } from './holder/getAllBrainAuthHolders';
import { getOneBrainAuthHolder } from './holder/getOneBrainAuthHolder';
import { getOneBrainAuthScopeFromInput } from './holder/getOneBrainAuthScopeFromInput';
import * as holderSetModule from './holder/setBrainAuthHolder';
import { withBrainAuthHolderMutex } from './holder/withBrainAuthHolderMutex';
import { getOneBrainAuthAccountRecord } from './record/getOneBrainAuthAccountRecord';
import { setBrainAuthAccountRecord } from './record/setBrainAuthAccountRecord';

/**
 * .mock = the oauth provider and the keyrack, via the op's context
 * .why = a real token needs a human at a browser and a seat set aside for tests (F6); `use` makes no
 *   provider call at all, so the fake keyrack is the only stand-in on its path. the account records
 *   and holders are real files in a temp home, and tree and repo key off a real temp git checkout
 * .real = the seat proof of `use`, owed with F6
 */

/**
 * .spy = the holder write, as a call-through: every call runs the real write
 * .why = case=8 [t1] needs a rival write to land between `use`'s write and its read back; a
 *   compiled module export cannot be redefined, so `jest.spyOn` cannot wrap it in place
 * .real = each call runs `setBrainAuthHolder` itself; one case adds the rival's real write after it
 */
jest.mock('./holder/setBrainAuthHolder', () => {
  const actual = jest.requireActual('./holder/setBrainAuthHolder');
  return { setBrainAuthHolder: jest.fn(actual.setBrainAuthHolder) };
});
const spySetHolder = holderSetModule.setBrainAuthHolder as jest.Mock;
const setHolderReal: typeof holderSetModule.setBrainAuthHolder =
  jest.requireActual('./holder/setBrainAuthHolder').setBrainAuthHolder;

const grove = new BrainAuthScope({ kind: 'grove', ref: null });

describe('setBrainAuthAccountInUse', () => {
  given('[case1] a at the grove, b parked (case=3 [t0])', () => {
    when('[t0] b is put to use at the grove', () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-grove',
          emails: ['a@example.com', 'b@example.com'],
        });
        const first = await parked.use({
          email: 'a@example.com',
          scope: grove,
        });
        const result = await parked.use({
          email: 'b@example.com',
          scope: grove,
        });
        return { ...parked, first, result };
      });

      then('the first use lands a onto a grove that held none', () => {
        expect(scene.first.outcome).toEqual('landed');
        expect(scene.first.before).toEqual(null);
        expect(scene.first.after).toEqual({
          email: 'a@example.com',
          orgId: 'org-a',
          via: grove,
        });
      });

      then(
        'it lands, before a and after b, each by email and org, via the grove',
        () => {
          expect(scene.result.outcome).toEqual('landed');
          expect(scene.result.before).toEqual({
            email: 'a@example.com',
            orgId: 'org-a',
            via: grove,
          });
          expect(scene.result.after).toEqual({
            email: 'b@example.com',
            orgId: 'org-b',
            via: grove,
          });
          expect(scene.result.warns).toEqual([]); // a lapse a year out names naught
        },
      );

      then("the grove holder holds b's parked token", () => {
        const holder = getOneBrainAuthHolder({
          home: scene.home,
          brain: 'claude',
          scope: grove,
        });
        expect(holder?.email).toEqual('b@example.com');
        expect(holder?.token).toEqual(
          scene.mocked.keyrack.get('b@example.com'),
        );
      });

      then('a stays parked, since a token never rotates', () => {
        expect(scene.mocked.keyrack.get('a@example.com')).toBeDefined();
      });

      then('the result carries no token, and matches its snapshot', () => {
        expect(JSON.stringify(scene.result)).not.toContain('token.');
        expect(scene.result).toMatchSnapshot();
      });
    });
  });

  given(
    '[case1b] a and b parked, and a rival holds the grove lock as it writes a (r7)',
    () => {
      when('[t0] b is put to use at the grove while the rival holds it', () => {
        const scene = useBeforeAll(async () => {
          const parked = await genSceneParked({
            slug: 'brains-auth-use-lock',
            emails: ['a@example.com', 'b@example.com'],
          });

          // the rival takes the lock, starts the use, writes a, and lets go
          const track = { isUseSettled: false };
          const held = await withBrainAuthHolderMutex(
            { home: parked.home, brain: 'claude', scope: grove },
            async () => {
              const useAwaited = parked.use({
                email: 'b@example.com',
                scope: grove,
              });
              void useAwaited.then(() =>
                Object.assign(track, { isUseSettled: true }),
              );
              await new Promise((done) => setTimeout(done, 300));
              const isUseSettledInHold = track.isUseSettled;
              setHolderReal({
                home: parked.home,
                brain: 'claude',
                holder: new BrainAuthHolder({
                  scope: grove,
                  email: 'a@example.com',
                  token: parked.mocked.keyrack.get('a@example.com')!,
                }),
              });
              return { useAwaited, isUseSettledInHold };
            },
          );
          const result = await held.useAwaited;
          return { isUseSettledInHold: held.isUseSettledInHold, result };
        });

        then('the use waits while the rival holds the lock', () => {
          expect(scene.isUseSettledInHold).toEqual(false);
        });

        then("the use then reads the rival's write as its before", () => {
          expect(scene.result.outcome).toEqual('landed');
          expect(scene.result.before?.email).toEqual('a@example.com');
          expect(scene.result.after.email).toEqual('b@example.com');
        });
      });
    },
  );

  given('[case2] a at the grove, c parked (case=4 [t0])', () => {
    when('[t0] c is put to use at @:driver2', () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-clone',
          emails: ['a@example.com', 'c@example.com'],
        });
        await parked.use({ email: 'a@example.com', scope: grove });
        const driver2 = new BrainAuthScope({ kind: 'clone', ref: 'driver2' });
        const result = await parked.use({
          email: 'c@example.com',
          scope: driver2,
        });
        return { ...parked, result, driver2 };
      });

      then('before is a via the grove, after is c via the clone', () => {
        expect(scene.result.before?.email).toEqual('a@example.com');
        expect(scene.result.before?.via).toEqual(grove);
        expect(scene.result.after.email).toEqual('c@example.com');
        expect(scene.result.after.via).toEqual(scene.driver2);
      });

      then('the grove still holds a', () => {
        const holder = getOneBrainAuthHolder({
          home: scene.home,
          brain: 'claude',
          scope: grove,
        });
        expect(holder?.email).toEqual('a@example.com');
      });
    });
  });

  given('[case3] a at the grove, b and c parked, in a git checkout', () => {
    when('[t0] b is put to use at the tree, then c at the repo', () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-checkout-home',
          emails: ['a@example.com', 'b@example.com', 'c@example.com'],
        });
        const cwd = genTempDir({ slug: 'brains-auth-use-checkout', git: true });
        await parked.use({ email: 'a@example.com', scope: grove });
        const tree = getOneBrainAuthScopeFromInput({ scope: 'tree', cwd });
        const repo = getOneBrainAuthScopeFromInput({ scope: 'repo', cwd });
        const usedTree = await parked.use({
          email: 'b@example.com',
          scope: tree,
          cwd,
        });
        const usedRepo = await parked.use({
          email: 'c@example.com',
          scope: repo,
          cwd,
        });
        return { ...parked, tree, repo, usedTree, usedRepo };
      });

      then(
        'the tree use reads before a via the grove, after b via the tree',
        () => {
          expect(scene.usedTree.before?.via).toEqual(grove);
          expect(scene.usedTree.after).toMatchObject({
            email: 'b@example.com',
            via: scene.tree,
          });
        },
      );

      then(
        'the repo use reads before a via the grove, after c via the repo',
        () => {
          expect(scene.usedRepo.before?.via).toEqual(grove);
          expect(scene.usedRepo.after).toMatchObject({
            email: 'c@example.com',
            via: scene.repo,
          });
        },
      );

      then('three holders sit apart: grove a, repo c, tree b', () => {
        const holders = getAllBrainAuthHolders({
          home: scene.home,
          brain: 'claude',
        });
        expect(
          holders
            .map((holder) => `${holder.scope.kind}=${holder.email}`)
            .sort(),
        ).toEqual([
          'grove=a@example.com',
          'repo=c@example.com',
          'tree=b@example.com',
        ]);
      });
    });
  });

  given('[case4] b already at the grove (case=10 [t3])', () => {
    when('[t0] b is put to use at the grove again', () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-unchanged',
          emails: ['b@example.com'],
        });
        await parked.use({ email: 'b@example.com', scope: grove });
        const result = await parked.use({
          email: 'b@example.com',
          scope: grove,
        });
        return { ...parked, result };
      });

      then('it is unchanged, before and after both b', () => {
        expect(scene.result.outcome).toEqual('unchanged');
        expect(scene.result.after.email).toEqual('b@example.com');
      });
    });
  });

  given('[case5] d is not parked (case=5 [t0])', () => {
    when('[t0] d is put to use at the grove', () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-absent',
          emails: ['a@example.com'],
        });
        const error = await getError(
          parked.use({ email: 'd@example.com', scope: grove }),
        );
        return { ...parked, error };
      });

      then('it refuses, names d, and lists what is held', () => {
        expect(scene.error).toBeInstanceOf(ConstraintError);
        expect(scene.error.message).toContain(
          'no parked account for d@example.com',
        );
        expect(scene.error.message).toContain('a@example.com');
      });

      then('no holder is written', () => {
        expect(
          getAllBrainAuthHolders({ home: scene.home, brain: 'claude' }),
        ).toEqual([]);
      });
    });
  });

  given('[case5b] b parked, but the keyrack will not open it', () => {
    when('[t0] b is put to use at the grove', () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-locked',
          emails: ['b@example.com'],
          keyrack: { locked: ['b@example.com'] },
        });
        const error = await getError(
          parked.use({ email: 'b@example.com', scope: grove }),
        );
        return { ...parked, error };
      });

      then('it refuses, and names the unlock, never the set', () => {
        expect(scene.error).toBeInstanceOf(ConstraintError);
        expect(scene.error.message).toContain('will not open it');
        expect(scene.error.message).toContain('rhx keyrack unlock');
        expect(scene.error.message).not.toContain('rhx brains auth set');
      });

      then('no holder is written', () => {
        expect(
          getAllBrainAuthHolders({ home: scene.home, brain: 'claude' }),
        ).toEqual([]);
      });
    });
  });

  given('[case5c] the owner has no keyrack at all', () => {
    when('[t0] b is put to use at the grove', () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-no-keyrack',
          emails: [],
          keyrack: { absent: true },
        });
        const error = await getError(
          parked.use({ email: 'b@example.com', scope: grove }),
        );
        return { ...parked, error };
      });

      then('it refuses, and names the keyrack init', () => {
        expect(scene.error).toBeInstanceOf(ConstraintError);
        expect(scene.error.message).toContain('no keyrack for this owner');
        expect(scene.error.message).toContain('rhx keyrack init');
      });
    });
  });

  given(
    '[case5d] d parked, its token revoked at the provider (case=5 [t2])',
    () => {
      when('[t0] d is put to use at the grove', () => {
        const scene = useBeforeAll(async () => {
          const parked = await genSceneParked({
            slug: 'brains-auth-use-revoked',
            emails: ['c@example.com'],
          });
          parked.mocked.provider.revoke({
            token: parked.mocked.keyrack.get('c@example.com') ?? '',
          });
          const result = await parked.use({
            email: 'c@example.com',
            scope: grove,
          });
          return { ...parked, result };
        });

        then(
          'it lands with no provider call; get is where revoked shows',
          () => {
            expect(scene.result.outcome).toEqual('landed');
            expect(scene.result.after.email).toEqual('c@example.com');
            expect(scene.mocked.provider.usageReads).toEqual([]);
          },
        );
      });
    },
  );

  given(
    '[case5e] a at the grove, and a rival use writes c between the write and its read back (case=8 [t1], [t2])',
    () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-racer',
          emails: ['a@example.com', 'b@example.com', 'c@example.com'],
        });
        await parked.use({ email: 'a@example.com', scope: grove });

        // the next write runs real, then the rival's real write lands on top
        spySetHolder.mockImplementationOnce(
          (args: Parameters<typeof setHolderReal>[0]) => {
            setHolderReal(args);
            setHolderReal({
              ...args,
              holder: new BrainAuthHolder({
                scope: grove,
                email: 'c@example.com',
                token: parked.mocked.keyrack.get('c@example.com') ?? '',
              }),
            });
          },
        );
        const error = await getError(
          parked.use({ email: 'b@example.com', scope: grove }),
        );
        const holderAfterRace = getOneBrainAuthHolder({
          home: parked.home,
          brain: 'claude',
          scope: grove,
        });
        const retry = await parked.use({
          email: 'b@example.com',
          scope: grove,
        });
        return { ...parked, error, holderAfterRace, retry };
      });

      when('[t1] the read back names c', () => {
        then(
          'it fails loud: the grove changed mid-use, and names retry',
          () => {
            expect(scene.error).toBeInstanceOf(MalfunctionError);
            expect(scene.error.message).toContain('grove changed mid-use');
            expect(scene.error.message).toContain('c@example.com');
            expect(scene.error.message).toContain('retry');
          },
        );

        then('the grove holds c whole, and b and c stay parked', () => {
          expect(scene.holderAfterRace?.email).toEqual('c@example.com');
          expect(scene.holderAfterRace?.token).toEqual(
            scene.mocked.keyrack.get('c@example.com'),
          );
          expect(scene.mocked.keyrack.get('b@example.com')).toBeDefined();
        });
      });

      when('[t2] the human retries', () => {
        then('it runs as a clean first attempt: before c, after b', () => {
          expect(scene.retry.outcome).toEqual('landed');
          expect(scene.retry.before?.email).toEqual('c@example.com');
          expect(scene.retry.after.email).toEqual('b@example.com');
        });
      });
    },
  );

  given(
    '[case5g] b at the grove, and the write to the target scope never takes (case=8 [t0b])',
    () => {
      const driver5 = new BrainAuthScope({ kind: 'clone', ref: 'driver5' });
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-write-lost',
          emails: ['b@example.com'],
        });
        await parked.use({ email: 'b@example.com', scope: grove });

        // the next write is lost: no holder lands at @:driver5
        spySetHolder.mockImplementationOnce(() => undefined);
        const errorFarther = await getError(
          parked.use({ email: 'b@example.com', scope: driver5 }),
        );

        // and again, at a home where no scope holds an account at all
        const parkedBare = await genSceneParked({
          slug: 'brains-auth-use-write-lost-bare',
          emails: ['b@example.com'],
        });
        spySetHolder.mockImplementationOnce(() => undefined);
        const errorNone = await getError(
          parkedBare.use({ email: 'b@example.com', scope: grove }),
        );
        return { ...parked, errorFarther, errorNone };
      });

      when(
        '[t0] the read back finds b, but from the grove, not @:driver5',
        () => {
          then(
            'it fails loud: use did not land, never landed via a farther holder',
            () => {
              expect(scene.errorFarther).toBeInstanceOf(MalfunctionError);
              expect(scene.errorFarther.message).toContain('use did not land');
              expect(scene.errorFarther.message).not.toContain('mid-use');
            },
          );
          then('target and after each read by email and org', () => {
            expect(scene.errorFarther.message).toContain(
              'b@example.com in org-b',
            );
          });
          then('no holder sits at @:driver5', () => {
            expect(
              getOneBrainAuthHolder({
                home: scene.home,
                brain: 'claude',
                scope: driver5,
              }),
            ).toBeNull();
          });
        },
      );

      when('[t1] the read back finds no account at all', () => {
        then('it fails loud: use did not land, after reads none', () => {
          expect(scene.errorNone).toBeInstanceOf(MalfunctionError);
          expect(scene.errorNone.message).toContain('use did not land');
          expect(scene.errorNone.message).toContain('none');
        });
      });
    },
  );

  given(
    '[case5f] c held by @:driver3, whose clone is dead (case=13 [t1])',
    () => {
      when('[t0] c is put to use at @:driver4', () => {
        const scene = useBeforeAll(async () => {
          const parked = await genSceneParked({
            slug: 'brains-auth-use-dead-holder',
            emails: ['c@example.com'],
          });
          const driver3 = new BrainAuthScope({ kind: 'clone', ref: 'driver3' });
          const driver4 = new BrainAuthScope({ kind: 'clone', ref: 'driver4' });
          await parked.use({ email: 'c@example.com', scope: driver3 });
          const result = await parked.use({
            email: 'c@example.com',
            scope: driver4,
          });
          return { ...parked, result, driver3 };
        });

        then(
          'it lands at @:driver4, and the stale copy at @:driver3 stays',
          () => {
            expect(scene.result.outcome).toEqual('landed');
            expect(scene.result.after.via).toEqual(
              new BrainAuthScope({ kind: 'clone', ref: 'driver4' }),
            );
            expect(
              getOneBrainAuthHolder({
                home: scene.home,
                brain: 'claude',
                scope: scene.driver3,
              })?.email,
            ).toEqual('c@example.com');
          },
        );
      });
    },
  );

  given('[case6] b parked, with a token that lapsed (case=5 [t1])', () => {
    when('[t0] b is put to use at the grove', () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-lapsed',
          emails: ['b@example.com'],
          lapsesAt: '2026-01-01T00:00:00.000Z',
        });
        const error = await getError(
          parked.use({ email: 'b@example.com', scope: grove }),
        );
        return { ...parked, error };
      });

      then('it refuses by the lapse date, and names the re-mint', () => {
        expect(scene.error).toBeInstanceOf(ConstraintError);
        expect(scene.error.message).toContain(
          'the token for b@example.com has lapsed',
        );
        expect(scene.error.message).toContain(
          'rhx brains auth set --account b@example.com',
        );
      });

      then('no holder is written', () => {
        expect(
          getAllBrainAuthHolders({ home: scene.home, brain: 'claude' }),
        ).toEqual([]);
      });
    });
  });

  given('[case7] b parked, and an env credential set (case=8 [t0])', () => {
    when('[t0] b is put to use at the grove', () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-outranked',
          emails: ['b@example.com'],
        });
        const error = await getError(
          parked.use({
            email: 'b@example.com',
            scope: grove,
            env: { ANTHROPIC_API_KEY: 'sample-not-a-key' },
          }),
        );
        return { ...parked, error };
      });

      then(
        'it refuses before any write, and names the env key to unset',
        () => {
          expect(scene.error).toBeInstanceOf(ConstraintError);
          expect(scene.error.message).toContain('use would not land');
          expect(scene.error.message).toContain('ANTHROPIC_API_KEY');
          expect(
            getAllBrainAuthHolders({ home: scene.home, brain: 'claude' }),
          ).toEqual([]);
        },
      );
    });
  });

  given('[case8] b parked, near its lapse, its last read week capped', () => {
    when('[t0] b is put to use at the grove, its lapse 8 days out', () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-near-lapse',
          emails: ['b@example.com'],
          lapsesAt: '2026-12-01T00:00:00.000Z',
        });
        const result = await parked.use({
          email: 'b@example.com',
          scope: grove,
        });
        return { ...parked, result };
      });

      then('it lands, and warns of the lapse with the renew', () => {
        expect(scene.result.outcome).toEqual('landed');
        expect(scene.result.warns).toEqual([
          'the token lapses 2026-12-01; renew with rhx brains auth set --account b@example.com',
        ]);
      });
    });

    when('[t1] b is put to use at the grove, its last read week capped', () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSceneParked({
          slug: 'brains-auth-use-capped',
          emails: ['b@example.com'],
        });
        const record = getOneBrainAuthAccountRecord({
          home: parked.home,
          brain: 'claude',
          email: 'b@example.com',
        })!;
        setBrainAuthAccountRecord({
          home: parked.home,
          record: new BrainAuthAccountRecord({
            ...record,
            weekLast: {
              window: genSampleBrainAuthUsageWindow({
                slug: 'week',
                usedShare: 1,
                resetsAt: '2026-11-25T00:00:00.000Z',
                capped: true,
              }),
              readAt: asIsoTimeStamp('2026-11-22T00:00:00.000Z'),
            },
          }),
        });
        const result = await parked.use({
          email: 'b@example.com',
          scope: grove,
        });
        return { ...parked, result };
      });

      then('it lands, and warns the week is capped until its reset', () => {
        expect(scene.result.outcome).toEqual('landed');
        expect(scene.result.warns).toEqual([
          'the week was capped at the last read, until 2026-11-25; a clone on it waits for that reset',
        ]);
      });
    });
  });
});
