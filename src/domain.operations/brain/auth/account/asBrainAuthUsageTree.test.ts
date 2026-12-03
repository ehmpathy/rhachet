import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { genSampleBrainAuthUsage } from '@src/.test/assets/genSampleBrainAuthUsage';
import { genSampleBrainAuthUsageWindow } from '@src/.test/assets/genSampleBrainAuthUsageWindow';

import { asBrainAuthUsageTree } from './asBrainAuthUsageTree';

const now = asIsoTimeStamp('2026-11-14T12:00:00Z');

const usageA = genSampleBrainAuthUsage({
  email: 'a@example.com',
  status: 'read',
  scopes: ['grove', '@:reviewer'],
  windows: [
    genSampleBrainAuthUsageWindow({
      slug: 'session',
      usedShare: 0.92,
      resetsAt: '2026-11-14T18:00:00Z',
    }),
    genSampleBrainAuthUsageWindow({
      slug: 'week',
      usedShare: 0.4,
      resetsAt: '2026-11-18T12:00:00Z',
    }),
  ],
  gifts: [
    { kind: 'full', count: 1, usable: 'now', endsAt: '2026-12-10T00:00:00Z' },
    {
      kind: 'partial',
      count: 2,
      usable: 'at-limit',
      endsAt: '2026-12-01T00:00:00Z',
    },
  ],
  sessionResetNow: true,
});

const usageC = genSampleBrainAuthUsage({
  email: 'c@example.com',
  status: 'read',
  windows: [
    genSampleBrainAuthUsageWindow({
      slug: 'week',
      usedShare: 1,
      resetsAt: '2026-11-15T12:00:00Z',
    }),
  ],
  tokenLapsesAt: '2026-12-01T00:00:00Z',
});

const usageD = genSampleBrainAuthUsage({
  email: 'd@example.com',
  status: 'revoked',
  weekStale: {
    window: genSampleBrainAuthUsageWindow({
      slug: 'week',
      usedShare: 0.6,
      resetsAt: '2026-11-16T12:00:00Z',
    }),
    readAt: '2026-11-13T09:00:00Z',
  },
});

describe('asBrainAuthUsageTree', () => {
  given(
    '[case1] three accounts: in use with gifts, capped near lapse, revoked',
    () => {
      when('[t0] the tree is rendered', () => {
        const tree = asBrainAuthUsageTree({
          keyrack: 'found',
          usages: [usageA, usageC, usageD],
          owner: 'ehmpath',
          now,
        });

        then('each account names every scope that holds it, or parked', () => {
          expect(tree).toContain('in use (grove, clone @:reviewer)');
          expect(tree).toContain('parked');
        });

        then('each window shows a bar, its used share, and its reset', () => {
          expect(tree).toContain('session = █████████░ 92% used, resets in 6h');
        });

        then(
          'a capped window reads capped, never a percent, on a full bar',
          () => {
            expect(tree).toContain('week = ██████████ capped, resets in 1d');
          },
        );

        then(
          'a full gift and a partial gift read apart; the session reset joins the 🎁 row',
          () => {
            expect(tree).toContain(
              '🎁 1 saved · usable now · expires 2026-12-10 · session reset available now',
            );
            expect(tree).toContain(
              '🎀 2 saved · usable at your limit · expires 2026-12-01',
            );
          },
        );

        then('a near lapse names the renew; a far one is a plain date', () => {
          expect(tree).toContain(
            'token lapses 2026-12-01 (16d) · renew with rhx brains auth set --account c@example.com',
          );
          expect(tree).toMatch(/token lapses 2027-11-01 \([^)]+\)\n/);
        });

        then(
          'a revoked account names the re-mint and keeps its stale week',
          () => {
            expect(tree).toContain('revoked · re-mint with');
            expect(tree).toContain('(stale 2026-11-13)');
          },
        );

        then('the owner leads the tree', () => {
          expect(tree.split('\n')[0]).toEqual('🧠 brains auth get');
          expect(tree.split('\n')[1]).toEqual('   ├─ owner = ehmpath');
        });

        then('the tree matches its snapshot', () => {
          expect(tree.split('\n')[0]).toEqual('🧠 brains auth get');
          expect(tree).toMatchSnapshot();
        });
      });
    },
  );

  given('[case2] no accounts parked', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthUsageTree({
        keyrack: 'found',
        usages: [],
        owner: 'ehmpath',
        now,
      });

      then('it names the owner it read, and the set that parks one', () => {
        expect(tree).toContain('├─ owner = ehmpath');
        expect(tree).toContain('no accounts parked');
        expect(tree).toContain('rhx brains auth set --account <email>');
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given('[case1b] a read account whose reset fields were unreadable', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthUsageTree({
        keyrack: 'found',
        usages: [
          genSampleBrainAuthUsage({
            email: 'a@example.com',
            status: 'read',
            gifts: null,
          }),
        ],
        owner: 'ehmpath',
        now,
      });

      then('the saved resets read unknown, never none', () => {
        expect(tree).toContain('saved resets = unknown');
        expect(tree).not.toContain('🎁');
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given('[case2b] no keyrack for the owner', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthUsageTree({
        keyrack: 'absent',
        usages: [],
        owner: 'ehmpath',
        now,
      });

      then('it names the absent keyrack, and the init that makes one', () => {
        expect(tree).toContain('no keyrack for this owner');
        expect(tree).toContain('rhx keyrack init --owner ehmpath');
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given(
    '[case2c] full resets of mixed usability, and a session reset with no full one',
    () => {
      when('[t0] the tree is rendered', () => {
        const tree = asBrainAuthUsageTree({
          keyrack: 'found',
          usages: [
            genSampleBrainAuthUsage({
              email: 'a@example.com',
              status: 'read',
              gifts: [
                {
                  kind: 'full',
                  count: 1,
                  usable: 'now',
                  endsAt: '2026-12-10T00:00:00Z',
                },
                {
                  kind: 'full',
                  count: 2,
                  usable: 'later',
                  endsAt: '2026-12-05T00:00:00Z',
                },
              ],
            }),
            genSampleBrainAuthUsage({
              email: 'b@example.com',
              status: 'read',
              gifts: [],
              sessionResetNow: true,
            }),
          ],
          owner: 'ehmpath',
          now,
        });

        then(
          'one row per kind: N saved, K usable now, the soonest expiry',
          () => {
            expect(tree).toContain(
              '🎁 3 saved · 1 usable now · expires 2026-12-05',
            );
            expect(tree.match(/🎁 \d+ saved/g)).toHaveLength(1);
            expect(tree).not.toContain('not usable yet');
          },
        );

        then(
          'a session reset with no full reset stands as its own 🎁 row',
          () => {
            expect(tree).toContain('🎁 session reset available now');
          },
        );

        then('the tree matches its snapshot', () => {
          expect(tree.split('\n')[0]).toEqual('🧠 brains auth get');
          expect(tree).toMatchSnapshot();
        });
      });
    },
  );

  given('[case3] each unread status, one per account', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthUsageTree({
        keyrack: 'found',
        usages: [
          genSampleBrainAuthUsage({
            email: 'a@example.com',
            status: 'lapsed',
            tokenLapsesAt: '2026-11-01T00:00:00.000Z',
          }),
          genSampleBrainAuthUsage({
            email: 'b@example.com',
            status: 'lacks-scope',
          }),
          genSampleBrainAuthUsage({
            email: 'c@example.com',
            status: 'rate-limited',
          }),
          genSampleBrainAuthUsage({ email: 'd@example.com', status: 'locked' }),
          genSampleBrainAuthUsage({
            email: 'e@example.com',
            status: 'unreadable',
          }),
          genSampleBrainAuthUsage({ email: 'f@example.com', status: 'absent' }),
        ],
        owner: 'ehmpath',
        now,
      });

      then('each names its own cause and fix', () => {
        expect(tree).toContain(
          'absent · the keyrack no longer holds this token · re-mint with rhx brains auth set --account f@example.com',
        );
        expect(tree).toContain('lapsed 2026-11-01 · re-mint with'); // case=5 [t3]
        expect(tree).toContain(
          'unreadable · token lacks user:profile · re-mint with',
        );
        expect(tree).toContain('rate-limited · the provider asked to wait');
        expect(tree).toContain('locked · the keyrack holds this token');
        expect(tree).toContain(
          'unreadable · server or network; a retry may help',
        );
      });

      then('a lapsed row names no second lapse line', () => {
        const branchLapsed = tree.split('├─ b@example.com')[0] ?? '';
        expect(branchLapsed).toContain('lapsed 2026-11-01 · re-mint with');
        expect(branchLapsed).not.toContain('token lapses');
      });

      then('the tree matches its snapshot', () => {
        expect(tree.split('\n')[0]).toEqual('🧠 brains auth get');
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given(
    '[case3b] two unreadable rows, one a drift and one a network fault (r2)',
    () => {
      when('[t0] the tree is rendered', () => {
        const tree = asBrainAuthUsageTree({
          keyrack: 'found',
          usages: [
            genSampleBrainAuthUsage({
              email: 'a@example.com',
              status: 'unreadable',
              readHttpStatus: 200,
              readFault: {
                kind: 'drift',
                detail:
                  'claude usage reply lacks a window key (seven_day); keys = five_hour',
              },
            }),
            genSampleBrainAuthUsage({
              email: 'b@example.com',
              status: 'unreadable',
              readFault: {
                kind: 'network',
                detail:
                  'TimeoutError: The operation was aborted due to timeout',
              },
            }),
          ],
          owner: 'ehmpath',
          now,
        });

        then(
          'the drift names what drifted, and a defect report as its cure',
          () => {
            expect(tree).toContain(
              'unreadable · the reply drifted from the shape rhachet reads (claude usage reply lacks a window key (seven_day); keys = five_hour); file a defect at ehmpathy/rhachet',
            );
          },
        );

        then(
          'the network fault names what the network said, and a retry',
          () => {
            expect(tree).toContain(
              'unreadable · server or network (TimeoutError: The operation was aborted due to timeout); a retry may help',
            );
          },
        );

        then('the tree matches its snapshot', () => {
          expect(tree.split('\n')[0]).toEqual('🧠 brains auth get');
          expect(tree).toMatchSnapshot();
        });
      });
    },
  );

  given('[case4] the grove account is outranked by an env credential', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthUsageTree({
        keyrack: 'found',
        usages: [
          genSampleBrainAuthUsage({
            email: 'a@example.com',
            status: 'read',
            scopes: ['grove'],
            outrankedBy: 'ANTHROPIC_API_KEY',
          }),
        ],
        owner: 'ehmpath',
        now,
      });

      then('the grove is marked, and the row names the key to unset', () => {
        expect(tree).toContain(
          'in use (grove outranked by env ANTHROPIC_API_KEY)',
        );
        expect(tree).toContain(
          'a clone of this env spends ANTHROPIC_API_KEY, not a@example.com; unset ANTHROPIC_API_KEY to spend it',
        );
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given(
    '[case5] an account held by a dead clone and a gone checkout (case=13)',
    () => {
      when('[t0] the tree is rendered', () => {
        const tree = asBrainAuthUsageTree({
          keyrack: 'found',
          usages: [
            genSampleBrainAuthUsage({
              email: 'c@example.com',
              status: 'read',
              scopes: ['@:driver3', '@:driver4', 'tree /gone/checkout'],
              orphans: { '@:driver3': 'dead', 'tree /gone/checkout': 'absent' },
            }),
          ],
          owner: 'ehmpath',
          now,
        });

        then(
          'each stale copy is marked, and each row names what sweeps it',
          () => {
            expect(tree).toContain(
              'in use (clone @:driver3 (dead), clone @:driver4, tree /gone/checkout (absent))',
            );
            expect(tree).toContain('rhx clone prune --mode apply sweeps it');
            expect(tree).toContain('a del of the account sweeps it');
            expect(tree).toMatchSnapshot();
          },
        );
      });
    },
  );

  given('[case6] a plan with a session limit and no weekly limit', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthUsageTree({
        keyrack: 'found',
        usages: [
          genSampleBrainAuthUsage({
            email: 'a@example.com',
            status: 'read',
            windows: [
              genSampleBrainAuthUsageWindow({
                slug: 'session',
                usedShare: 0.3,
                resetsAt: '2026-11-14T16:00:00Z',
              }),
            ],
          }),
        ],
        owner: 'ehmpath',
        now,
      });

      then('the week row says the plan sets no weekly limit', () => {
        expect(tree).toContain('week = no weekly limit on this plan');
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given('[case7] a plan with a weekly limit', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthUsageTree({
        keyrack: 'found',
        usages: [usageC],
        owner: null,
        now,
      });

      then('no absent-limit row is drawn', () => {
        expect(tree).not.toContain('no weekly limit');
      });
    });
  });
});
