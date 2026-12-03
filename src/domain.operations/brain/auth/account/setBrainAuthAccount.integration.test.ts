import { ConstraintError, MalfunctionError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { asSnapClockMasked } from '@src/.test/assets/asSnapClockMasked';
import { genMockedContextBrainAuthAccount } from '@src/.test/assets/genMockedContextBrainAuthAccount';
import { genSampleBrainAuthAccount } from '@src/.test/assets/genSampleBrainAuthAccount';
import { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { getOneBrainAuthHolder } from './holder/getOneBrainAuthHolder';
import { setBrainAuthHolder } from './holder/setBrainAuthHolder';
import { getOneBrainAuthAccountRecord } from './record/getOneBrainAuthAccountRecord';
import { getOneBrainAuthAccountRecordPath } from './record/getOneBrainAuthAccountRecordPath';
import { setBrainAuthAccount } from './setBrainAuthAccount';

/**
 * .mock = the browser approval, the oauth provider, and the keyrack, via the op's context
 * .why = a real `set` needs a human at a browser and a seat set aside for tests (F6); the mint's
 *   listener and exchange are proven apart (`getOneClaudeTokenMinted.integration.test.ts`), and the
 *   real mint on a seat by the spike. the account record and holders are real files in a temp home
 * .real = the seat proof of `set`, owed with F6
 */

const accountB = genSampleBrainAuthAccount({
  email: 'b@example.com',
  orgId: 'org-b',
});
const accountC = genSampleBrainAuthAccount({
  email: 'c@example.com',
  orgId: 'org-c',
});
const grove = new BrainAuthScope({ kind: 'grove', ref: null });

describe('setBrainAuthAccount', () => {
  given('[case1] an account the keyrack does not hold (case=1 [t0])', () => {
    when('[t0] the human approves as b', () => {
      const scene = useBeforeAll(async () => {
        const home = genTempDir({ slug: 'brains-auth-set-new' });
        const mocked = genMockedContextBrainAuthAccount({
          accounts: [accountB],
        });
        mocked.approveAs({ email: 'b@example.com' });
        const result = await setBrainAuthAccount(
          { owner: null, email: 'b@example.com', home },
          mocked.context,
        );
        return { home, mocked, result };
      });

      then('b is stored, named by the profile read', () => {
        expect(scene.result.outcome).toEqual('stored');
        expect(scene.result.account).toEqual(accountB);
        expect(scene.result.plan).toEqual('claude_max');
      });

      then('the keyrack holds the minted token under b', () => {
        expect(scene.mocked.keyrack.get('b@example.com')).toMatch(
          /^token\.b@example\.com\./,
        );
      });

      then('the record holds who b is and when its token lapses', () => {
        const record = getOneBrainAuthAccountRecord({
          home: scene.home,
          brain: 'claude',
          email: 'b@example.com',
        });
        expect(record?.account).toEqual(accountB);
        expect(record?.lapsesAt).toEqual('2027-11-23T00:00:00Z');
        expect(record?.weekLast).toBeNull();
      });

      then('the result carries no token, and matches its snapshot', () => {
        expect(JSON.stringify(scene.result)).not.toContain('token.');
        expect(asSnapClockMasked({ value: scene.result })).toMatchSnapshot();
      });
    });
  });

  given('[case2] b held, and at the grove (case=1 [t1])', () => {
    when('[t0] the human renews b', () => {
      const scene = useBeforeAll(async () => {
        const home = genTempDir({ slug: 'brains-auth-set-renew' });
        const mocked = genMockedContextBrainAuthAccount({
          accounts: [accountB],
        });
        const tokenOld = mocked.provider.issueToken({ email: 'b@example.com' });
        mocked.keyrack.set('b@example.com', tokenOld);
        setBrainAuthHolder({
          home,
          brain: 'claude',
          holder: new BrainAuthHolder({
            scope: grove,
            email: 'b@example.com',
            token: tokenOld,
          }),
        });
        mocked.approveAs({ email: 'b@example.com' });
        const result = await setBrainAuthAccount(
          { owner: null, email: 'b@example.com', home },
          mocked.context,
        );
        return { home, mocked, result, tokenOld };
      });

      then('it reports renewed, and names the grove as rewritten', () => {
        expect(scene.result.outcome).toEqual('renewed');
        expect(scene.result.scopesRenewed).toEqual([grove]);
      });

      then('the keyrack and the grove both hold the new token', () => {
        const tokenNew = scene.mocked.keyrack.get('b@example.com');
        expect(tokenNew).not.toEqual(scene.tokenOld);
        expect(
          getOneBrainAuthHolder({
            home: scene.home,
            brain: 'claude',
            scope: grove,
          })?.token,
        ).toEqual(tokenNew);
      });
    });
  });

  given('[case3] the human approves as c, not b (case=1 [t2])', () => {
    when('[t0] the set runs for b', () => {
      const scene = useBeforeAll(async () => {
        const home = genTempDir({ slug: 'brains-auth-set-other' });
        const mocked = genMockedContextBrainAuthAccount({
          accounts: [accountB, accountC],
        });
        mocked.approveAs({ email: 'c@example.com' });
        const error = await getError(
          setBrainAuthAccount(
            { owner: null, email: 'b@example.com', home },
            mocked.context,
          ),
        );
        return { home, mocked, error };
      });

      then('it refuses as a constraint, names both, and the fix', () => {
        expect(scene.error).toBeInstanceOf(ConstraintError);
        expect(scene.error.message).toContain(
          'the token is for c@example.com, not b@example.com',
        );
        expect(scene.error.message).toMatchSnapshot();
      });

      then('naught is parked, and no record is written', () => {
        expect(scene.mocked.keyrack.size).toEqual(0);
        expect(
          getOneBrainAuthAccountRecord({
            home: scene.home,
            brain: 'claude',
            email: 'c@example.com',
          }),
        ).toBeNull();
      });
    });
  });

  given('[case4] the human declines, or never approves', () => {
    when('[t0] the approval is declined', () => {
      then('it refuses as a constraint, and naught is parked', async () => {
        const mocked = genMockedContextBrainAuthAccount({
          accounts: [accountB],
        });
        mocked.setMintOutcome({
          outcome: { status: 'refused', reason: 'access_denied' },
        });
        const error = await getError(
          setBrainAuthAccount(
            {
              owner: null,
              email: 'b@example.com',
              home: genTempDir({ slug: 'brains-auth-set-declined' }),
            },
            mocked.context,
          ),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('the approval was declined');
        expect(mocked.keyrack.size).toEqual(0);
      });
    });

    when('[t1] no approval arrives', () => {
      then(
        'it refuses as a constraint: the mint did not complete',
        async () => {
          const mocked = genMockedContextBrainAuthAccount({
            accounts: [accountB],
          });
          const error = await getError(
            setBrainAuthAccount(
              {
                owner: null,
                email: 'b@example.com',
                home: genTempDir({ slug: 'brains-auth-set-closed' }),
              },
              mocked.context,
            ),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('the mint did not complete');
        },
      );
    });
  });

  given(
    '[case5] b held in org-b, and the human approves b in another org (a7)',
    () => {
      when('[t0] the set runs for b', () => {
        then('it refuses, and the held token stays parked', async () => {
          const home = genTempDir({ slug: 'brains-auth-set-org-clash' });
          const mocked = genMockedContextBrainAuthAccount({
            accounts: [accountB],
          });
          mocked.approveAs({ email: 'b@example.com' });
          await setBrainAuthAccount(
            { owner: null, email: 'b@example.com', home },
            mocked.context,
          );
          const tokenHeld = mocked.keyrack.get('b@example.com');
          mocked.approveAs({
            email: 'b@example.com',
            account: genSampleBrainAuthAccount({
              email: 'b@example.com',
              orgId: 'org-other',
            }),
          });
          const error = await getError(
            setBrainAuthAccount(
              { owner: null, email: 'b@example.com', home },
              mocked.context,
            ),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('another org');
          expect(mocked.keyrack.get('b@example.com')).toEqual(tokenHeld);
        });
      });
    },
  );

  given('[case6] the keyrack write faults after the mint (case=1 [t4])', () => {
    when('[t0] the set runs for b', () => {
      const scene = useBeforeAll(async () => {
        const home = genTempDir({ slug: 'brains-auth-set-write-fault' });
        const mocked = genMockedContextBrainAuthAccount({
          accounts: [accountB],
          options: { slotWriteFaults: true },
        });
        mocked.approveAs({ email: 'b@example.com' });
        const error = await getError(
          setBrainAuthAccount(
            { owner: null, email: 'b@example.com', home },
            mocked.context,
          ),
        );
        return { home, mocked, error };
      });

      then(
        'it fails as a malfunction, and names that the park did not complete',
        () => {
          expect(scene.error).toBeInstanceOf(MalfunctionError);
          expect(scene.error.message).toContain(
            'the new token could not be parked in the keyrack',
          );
          expect(scene.error.message).toContain('the park did not complete');
          expect(scene.error.message).not.toContain('token.b@example.com');
        },
      );

      then('no record is written', () => {
        expect(
          getOneBrainAuthAccountRecord({
            home: scene.home,
            brain: 'claude',
            email: 'b@example.com',
          }),
        ).toBeNull();
      });
    });
  });

  given(
    '[case6b] the keyrack refuses the write as a caller fix after the mint (r6 i003)',
    () => {
      when('[t0] the set runs for b', () => {
        const scene = useBeforeAll(async () => {
          const home = genTempDir({ slug: 'brains-auth-set-write-refused' });
          const mocked = genMockedContextBrainAuthAccount({
            accounts: [accountB],
            options: { slotWriteFaults: 'constraint' },
          });
          mocked.approveAs({ email: 'b@example.com' });
          const error = await getError(
            setBrainAuthAccount(
              { owner: null, email: 'b@example.com', home },
              mocked.context,
            ),
          );
          return { home, mocked, error };
        });

        then(
          'it stays a constraint, so the caller is told the fix is theirs',
          () => {
            expect(scene.error).toBeInstanceOf(ConstraintError);
            expect(scene.error.message).toContain(
              'the new token could not be parked in the keyrack',
            );
            expect(scene.error.message).not.toContain('token.b@example.com');
          },
        );
      });
    },
  );

  given(
    '[case6c] the record write faults after the token is parked (r7)',
    () => {
      when('[t0] the set runs for b', () => {
        const scene = useBeforeAll(async () => {
          const home = genTempDir({ slug: 'brains-auth-set-post-park-fault' });
          const mocked = genMockedContextBrainAuthAccount({
            accounts: [accountB],
          });
          mocked.approveAs({ email: 'b@example.com' });

          // once the token is parked, a file squats where the records dir belongs
          const recordsDir = dirname(
            getOneBrainAuthAccountRecordPath({
              home,
              brain: 'claude',
              email: 'b@example.com',
            }),
          );
          const context = {
            ...mocked.context,
            setSlotToken: async (
              input: Parameters<typeof mocked.context.setSlotToken>[0],
            ) => {
              await mocked.context.setSlotToken(input);
              mkdirSync(dirname(recordsDir), { recursive: true });
              writeFileSync(recordsDir, 'not a dir');
            },
          };
          const error = await getError(
            setBrainAuthAccount(
              { owner: null, email: 'b@example.com', home },
              context,
            ),
          );
          return { mocked, error };
        });

        then(
          'it fails as a malfunction that names the token as parked, with its cause',
          () => {
            expect(scene.error.message).toContain(
              'the new token is parked, but its record or holders were not refreshed',
            );
            expect(scene.error).toBeInstanceOf(MalfunctionError);
            expect(
              String(
                (scene.error as MalfunctionError).metadata?.cause, // getError types its result wide; the line above narrows it
              ),
            ).toContain('ENOTDIR');
            expect(scene.error.message).not.toContain('token.b@example.com');
          },
        );

        then('the keyrack holds the new token', () => {
          expect(scene.mocked.keyrack.get('b@example.com')).toBeDefined();
        });
      });
    },
  );

  given('[case6b] two sets for b run at once (racer)', () => {
    when('[t0] both are approved as b', () => {
      const scene = useBeforeAll(async () => {
        const home = genTempDir({ slug: 'brains-auth-set-racer' });
        const mocked = genMockedContextBrainAuthAccount({
          accounts: [accountB],
        });
        mocked.approveAs({ email: 'b@example.com' });
        const results = await Promise.all([
          setBrainAuthAccount(
            { owner: null, email: 'b@example.com', home },
            mocked.context,
          ),
          setBrainAuthAccount(
            { owner: null, email: 'b@example.com', home },
            mocked.context,
          ),
        ]);
        return { home, mocked, results };
      });

      then('both succeed, and the keyrack holds one live token for b', () => {
        expect(scene.results.map((result) => result.account)).toEqual([
          accountB,
          accountB,
        ]);
        expect(scene.mocked.provider.mints).toEqual([
          'b@example.com',
          'b@example.com',
        ]);
        expect(scene.mocked.keyrack.get('b@example.com')).toMatch(
          /^token\.b@example\.com\.[12]$/,
        );
      });

      then('the record names b whole, never torn', () => {
        expect(
          getOneBrainAuthAccountRecord({
            home: scene.home,
            brain: 'claude',
            email: 'b@example.com',
          })?.account,
        ).toEqual(accountB);
      });
    });
  });

  given('[case7] the profile read faults with the new token', () => {
    when('[t0] the set runs for b', () => {
      const scene = useBeforeAll(async () => {
        const home = genTempDir({ slug: 'brains-auth-set-profile-fault' });
        const mocked = genMockedContextBrainAuthAccount({
          accounts: [accountB],
          options: { profileFaults: true },
        });
        mocked.approveAs({ email: 'b@example.com' });
        const error = await getError(
          setBrainAuthAccount(
            { owner: null, email: 'b@example.com', home },
            mocked.context,
          ),
        );
        return { home, mocked, error };
      });

      then('it fails as a malfunction, and names the retry', () => {
        expect(scene.error).toBeInstanceOf(MalfunctionError);
        expect(scene.error.message).toContain(
          'the new token could not name its account',
        );
        expect(scene.error.message).toContain(
          'rhx brains auth set --account b@example.com',
        );
      });

      then('naught is parked, and no record is written', () => {
        expect(scene.mocked.keyrack.size).toEqual(0);
        expect(
          getOneBrainAuthAccountRecord({
            home: scene.home,
            brain: 'claude',
            email: 'b@example.com',
          }),
        ).toBeNull();
      });
    });
  });
});
