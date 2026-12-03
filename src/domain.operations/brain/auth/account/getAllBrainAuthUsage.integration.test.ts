import { asIsoTimeStamp } from 'iso-time';
import { getError, given, then, useBeforeAll, when } from 'test-fns';
import { getUuid } from 'uuid-fns';

import { genSampleBrainAuthSceneParked } from '@src/.test/assets/genSampleBrainAuthSceneParked';
import { genSampleClaudeUsageGrant } from '@src/.test/assets/genSampleClaudeUsageGrant';
import { genSampleClaudeUsageReply } from '@src/.test/assets/genSampleClaudeUsageReply';
import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';
import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { getAllBrainAuthHolders } from '@src/domain.operations/brain/auth/account/holder/getAllBrainAuthHolders';
import { getOneBrainAuthAccountRecord } from '@src/domain.operations/brain/auth/account/record/getOneBrainAuthAccountRecord';
import { setBrainAuthAccountsWeekLast } from '@src/domain.operations/brain/auth/account/record/setBrainAuthAccountsWeekLast';

import { getAllBrainAuthUsage } from './getAllBrainAuthUsage';

const grove = new BrainAuthScope({ kind: 'grove', ref: null });
const reviewer = new BrainAuthScope({ kind: 'clone', ref: 'reviewer' });

// .note = 2026-11-23 is a monday; a week that resets on tuesday sorts before one that resets thursday
const genReply = genSampleClaudeUsageReply;

const grantFull = genSampleClaudeUsageGrant({
  resetsLeft: 1,
  clears: ['seven_day', 'seven_day_overage_included'],
  usableNow: true,
  endsAt: '2026-12-10T22:00:00+00:00',
});

/**
 * .what = read the usage of a scene, wrapped in an object
 * .why = useBeforeAll hands back a proxy, which forwards property reads but not array methods
 */
const readUsages = async (input: {
  scene: Awaited<ReturnType<typeof genSampleBrainAuthSceneParked>>;
  account?: string;
  env?: NodeJS.ProcessEnv;
  now?: string;
}) => {
  const read = await getAllBrainAuthUsage(
    {
      owner: null,
      home: input.scene.home,
      brain: 'claude',
      account: input.account ?? '@all',
      cwd: input.scene.home,
      env: input.env ?? {},
      now: input.now ? asIsoTimeStamp(input.now) : input.scene.now,
    },
    input.scene.mocked.context,
  );
  return { usages: read.usages, keyrack: read.keyrack };
};

describe('getAllBrainAuthUsage', () => {
  given(
    '[case1] three parked accounts: a at the grove and @:reviewer, b with a gift, c parked only',
    () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSampleBrainAuthSceneParked({
          slug: 'get-usage-three',
          emails: ['a@example.com', 'b@example.com', 'c@example.com'],
          usage: {
            replies: {
              'a@example.com': genReply({
                weekUsed: 40,
                weekResetsAt: '2026-11-26T12:00:00+00:00',
              }),
              'b@example.com': genReply({
                weekUsed: 70,
                weekResetsAt: '2026-11-24T12:00:00+00:00',
                grants: [grantFull],
                sessionResetNow: true,
              }),
            },
          },
        });
        await parked.use({ email: 'a@example.com', scope: grove });
        await parked.use({ email: 'a@example.com', scope: reviewer });
        const keyrackBefore = new Map(parked.mocked.keyrack);
        const holdersBefore = getAllBrainAuthHolders({
          home: parked.home,
          brain: 'claude',
        });
        return { parked, keyrackBefore, holdersBefore };
      });

      when('[t0] every account is read', () => {
        const read = useBeforeAll(async () =>
          readUsages({ scene: scene.parked }),
        );

        then(
          'the rows sort by the week reset, soonest in the week first, unknown last',
          () => {
            expect(read.usages.map((usage) => usage.email)).toEqual([
              'b@example.com',
              'a@example.com',
              'c@example.com',
            ]);
          },
        );

        then('each row is read, and names every scope that holds it', () => {
          expect(read.usages.map((usage) => usage.status)).toEqual([
            'read',
            'read',
            'read',
          ]);
          const rowA = read.usages.find(
            (usage) => usage.email === 'a@example.com',
          );
          expect(rowA?.scopes.map((held) => held.scope.kind).sort()).toEqual([
            'clone',
            'grove',
          ]);
          const rowC = read.usages.find(
            (usage) => usage.email === 'c@example.com',
          );
          expect(rowC?.scopes).toEqual([]);
        });

        then(
          'the read writes no record; the get action keeps the week (r4)',
          () => {
            const recordA = getOneBrainAuthAccountRecord({
              home: scene.parked.home,
              brain: 'claude',
              email: 'a@example.com',
            });
            expect(recordA?.weekLast).toEqual(null);
          },
        );

        then('a gift and the session reset are read from the reply', () => {
          const rowB = read.usages.find(
            (usage) => usage.email === 'b@example.com',
          );
          expect(
            rowB?.gifts?.map((gift) => [gift.kind, gift.count, gift.usable]),
          ).toEqual([['full', 1, 'now']]);
          expect(rowB?.sessionResetNow).toEqual(true);
        });

        then(
          'each row names its plan and its token lapse, from the record',
          () => {
            expect(
              read.usages.every((usage) => usage.plan === 'claude_max'),
            ).toEqual(true);
            expect(
              read.usages.every((usage) => usage.tokenLapsesAt !== null),
            ).toEqual(true);
          },
        );

        then('the read writes no token and no holder, and mints naught', () => {
          expect(new Map(scene.parked.mocked.keyrack)).toEqual(
            scene.keyrackBefore,
          );
          expect(
            getAllBrainAuthHolders({
              home: scene.parked.home,
              brain: 'claude',
            }),
          ).toEqual(scene.holdersBefore);
          expect(scene.parked.mocked.provider.mints).toEqual([
            'a@example.com',
            'b@example.com',
            'c@example.com',
          ]);
        });
      });

      when('[t0b] two reads run at once (case=9 [t1])', () => {
        const reads = useBeforeAll(async () => {
          const [one, two] = await Promise.all([
            readUsages({ scene: scene.parked }),
            readUsages({ scene: scene.parked }),
          ]);
          return { one, two };
        });

        then('both answer the same rows, and neither writes a token', () => {
          expect(reads.one.usages.map((usage) => usage.email)).toEqual(
            reads.two.usages.map((usage) => usage.email),
          );
          expect(
            reads.one.usages.every((usage) => usage.status === 'read'),
          ).toEqual(true);
          expect(new Map(scene.parked.mocked.keyrack)).toEqual(
            scene.keyrackBefore,
          );
        });
      });

      when('[t1] the grove read runs under an env credential', () => {
        const read = useBeforeAll(async () =>
          readUsages({
            scene: scene.parked,
            account: 'a@example.com',
            env: { ANTHROPIC_API_KEY: 'sample-key' },
          }),
        );

        then('only the grove scope is marked outranked, by the key', () => {
          expect(read.usages.map((usage) => usage.email)).toEqual([
            'a@example.com',
          ]);
          const byKind = Object.fromEntries(
            (read.usages[0]?.scopes ?? []).map((held) => [
              held.scope.kind,
              held.outrankedBy,
            ]),
          );
          expect(byKind).toEqual({ grove: 'ANTHROPIC_API_KEY', clone: null });
        });
      });

      when('[t2] an account not parked is asked for', () => {
        then('it refuses, and names the account asked for', async () => {
          const error = await getError(
            readUsages({ scene: scene.parked, account: 'z@example.com' }),
          );
          expect(error.constructor.name).toEqual('ConstraintError');
          expect(error.message).toContain('z@example.com');
        });
      });
    },
  );

  given('[case6] the owner has no keyrack at all', () => {
    const scene = useBeforeAll(async () =>
      genSampleBrainAuthSceneParked({
        slug: 'get-usage-no-keyrack',
        emails: [],
        keyrack: { absent: true },
      }),
    );

    when('[t0] every account is read', () => {
      const read = useBeforeAll(async () => readUsages({ scene }));

      then('it reads no rows, and names the keyrack absent', () => {
        expect(read.usages).toEqual([]);
        expect(read.keyrack).toEqual('absent');
      });
    });

    when('[t1] one account is asked for', () => {
      then('it refuses, and names the keyrack init', async () => {
        const error = await getError(
          readUsages({ scene, account: 'a@example.com' }),
        );
        expect(error.constructor.name).toEqual('ConstraintError');
        expect(error.message).toContain('no keyrack for this owner');
        expect(error.message).toContain('rhx keyrack init');
      });
    });
  });

  given('[case2] a token read once, then revoked by the provider', () => {
    const scene = useBeforeAll(async () =>
      genSampleBrainAuthSceneParked({
        slug: 'get-usage-revoked',
        emails: ['a@example.com'],
        usage: {
          replies: {
            'a@example.com': genReply({
              weekUsed: 55,
              weekResetsAt: '2026-11-26T12:00:00+00:00',
            }),
          },
        },
      }),
    );

    when('[t0] it is read, revoked, then read again', () => {
      const reads = useBeforeAll(async () => {
        const first = await readUsages({
          scene,
          now: '2026-11-23T00:00:00.000Z',
        });
        await setBrainAuthAccountsWeekLast({
          home: scene.home,
          brain: 'claude',
          usages: first.usages,
          now: asIsoTimeStamp('2026-11-23T00:00:00.000Z'),
        });
        const token = scene.mocked.keyrack.get('a@example.com') ?? '';
        scene.mocked.provider.revoke({ token });
        const second = await readUsages({
          scene,
          now: '2026-11-23T06:00:00.000Z',
        });
        return { first, second };
      });

      then('the first read answers', () => {
        expect(reads.first.usages[0]?.status).toEqual('read');
      });

      then(
        'the second reads revoked, and keeps the last week that answered, tagged stale',
        () => {
          const row = reads.second.usages[0];
          expect(row?.status).toEqual('revoked');
          expect(row?.weekStale?.window.usedShare).toEqual(0.55);
          expect(
            row?.weekStale?.readAt.startsWith('2026-11-23T00:00:00'),
          ).toEqual(true);
        },
      );
    });
  });

  given('[case3] two tokens past their lapse date', () => {
    const scene = useBeforeAll(async () =>
      genSampleBrainAuthSceneParked({
        slug: 'get-usage-lapsed',
        emails: ['a@example.com', 'b@example.com'],
        lapsesAt: '2026-11-22T00:00:00.000Z',
      }),
    );

    when('[t0] every account is read after the lapse', () => {
      const read = useBeforeAll(async () => readUsages({ scene }));

      then('a lapsed token is known by its date, with no call', () => {
        expect(read.usages.map((usage) => usage.status)).toEqual([
          'lapsed',
          'lapsed',
        ]);
        expect(scene.mocked.provider.usageReads).toEqual([]);
      });
    });
  });

  given(
    '[case3b] a live token whose usage reply drifted from the shape read (r2)',
    () => {
      const scene = useBeforeAll(async () =>
        genSampleBrainAuthSceneParked({
          slug: 'get-usage-drift',
          emails: ['a@example.com'],
          usage: { replies: { 'a@example.com': { five_hour: null } } },
        }),
      );

      when('[t0] the account is read', () => {
        const read = useBeforeAll(async () => readUsages({ scene }));

        then(
          'the row reads unreadable, and names the drift and the keys held',
          () => {
            expect(read.usages.map((usage) => usage.status)).toEqual([
              'unreadable',
            ]);
            expect(read.usages[0]?.readFault).toEqual({
              kind: 'drift',
              detail:
                'claude usage reply lacks a window key (seven_day); keys = five_hour',
            });
          },
        );
      });
    },
  );

  given(
    '[case3c] a@ listed by the keyrack, its token no longer held (r9 i003)',
    () => {
      const scene = useBeforeAll(async () =>
        genSampleBrainAuthSceneParked({
          slug: 'get-usage-slot-emptied',
          emails: ['a@example.com'],
          keyrack: { emptied: ['a@example.com'] },
        }),
      );

      when('[t0] the account is read', () => {
        const read = useBeforeAll(async () => readUsages({ scene }));

        then(
          'the row reads absent, never revoked, and no call was made',
          () => {
            expect(read.usages.map((usage) => usage.status)).toEqual([
              'absent',
            ]);
            expect(read.usages[0]?.readHttpStatus).toEqual(null);
            expect(scene.mocked.provider.usageReads).toEqual([]);
          },
        );
      });
    },
  );

  given(
    '[case4] live tokens, one with no user:profile, one rate-limited',
    () => {
      const scene = useBeforeAll(async () =>
        genSampleBrainAuthSceneParked({
          slug: 'get-usage-faults',
          emails: ['a@example.com', 'b@example.com'],
          usage: {
            lacksScope: ['a@example.com'],
            rateLimited: ['b@example.com'],
          },
        }),
      );

      when('[t0] every account is read', () => {
        const read = useBeforeAll(async () => readUsages({ scene }));

        then('each names its own status, never revoked', () => {
          const byEmail = Object.fromEntries(
            read.usages.map((usage) => [usage.email, usage.status]),
          );
          expect(byEmail).toEqual({
            'a@example.com': 'lacks-scope',
            'b@example.com': 'rate-limited',
          });
        });
      });
    },
  );

  given(
    '[case5] c@ held by @:driver3, whose clone is dead, and by @:driver4, whose clone is alive (case=13)',
    () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSampleBrainAuthSceneParked({
          slug: 'get-usage-dead-holder',
          emails: ['c@example.com'],
        });

        // a socket clone with no server reads DEAD; a socketless clone on this live pid reads DEAF
        await genSampleCloneOndisk({
          repoPath: parked.home,
          serial: getUuid(),
          slug: 'driver3',
          socketEligible: true,
        });
        await genSampleCloneOndisk({
          repoPath: parked.home,
          serial: getUuid(),
          slug: 'driver4',
          socketEligible: false,
        });
        await parked.use({
          email: 'c@example.com',
          scope: new BrainAuthScope({ kind: 'clone', ref: 'driver3' }),
        });
        await parked.use({
          email: 'c@example.com',
          scope: new BrainAuthScope({ kind: 'clone', ref: 'driver4' }),
        });
        return parked;
      });

      when('[t0] every account is read', () => {
        const read = useBeforeAll(async () => readUsages({ scene }));

        then("c@'s row marks @:driver3 dead, and @:driver4 not", () => {
          expect(
            (read.usages[0]?.scopes ?? [])
              .map((held) => [held.scope.ref, held.orphan])
              .sort(),
          ).toEqual([
            ['driver3', 'dead'],
            ['driver4', null],
          ]);
        });

        then(
          "c@'s usage reads with its parked token, as for any account",
          () => {
            expect(read.usages[0]?.status).toEqual('read');
          },
        );
      });
    },
  );
});
