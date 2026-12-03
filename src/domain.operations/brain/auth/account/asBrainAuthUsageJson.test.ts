import { given, then, when } from 'test-fns';

import { asSnapClockMasked } from '@src/.test/assets/asSnapClockMasked';
import { genSampleBrainAuthUsage } from '@src/.test/assets/genSampleBrainAuthUsage';
import { genSampleBrainAuthUsageWindow } from '@src/.test/assets/genSampleBrainAuthUsageWindow';

import { asBrainAuthUsageJson } from './asBrainAuthUsageJson';

// a known reset; the snapshot shows its date, never its clock (no clock stamp in a tracked .snap)
const resetsAtKnown = '2026-11-14T18:00:00Z';

const usageRead = genSampleBrainAuthUsage({
  email: 'a@example.com',
  status: 'read',
  scopes: ['grove', '@:reviewer'],
  outrankedBy: 'ANTHROPIC_API_KEY',
  windows: [
    genSampleBrainAuthUsageWindow({
      slug: 'session',
      usedShare: 0.92,
      resetsAt: resetsAtKnown,
    }),
    genSampleBrainAuthUsageWindow({
      slug: 'week',
      usedShare: 0.4,
      resetsAt: null,
    }),
  ],
  gifts: [{ kind: 'full', count: 1, usable: 'now', endsAt: null }],
});

const usageLimited = genSampleBrainAuthUsage({
  email: 'b@example.com',
  status: 'rate-limited',
});

const usageRevoked = genSampleBrainAuthUsage({
  email: 'd@example.com',
  status: 'revoked',
  tokenLapsesAt: null,
});

describe('asBrainAuthUsageJson', () => {
  given(
    '[case1] three accounts: read with windows, rate-limited, revoked',
    () => {
      when('[t0] the envelope is built and serialized', () => {
        const json = asBrainAuthUsageJson({
          keyrack: 'found',
          usages: [usageRead, usageLimited, usageRevoked],
          owner: 'ehmpath',
        });
        const text = JSON.stringify(json, null, 2);

        then('it names the owner, then one row per account in order', () => {
          expect(Object.keys(json).sort()).toEqual([
            'accounts',
            'keyrack',
            'owner',
          ]);
          expect(json.owner).toEqual('ehmpath');
          expect(json.keyrack).toEqual('found');
          expect(json.accounts.map((row) => row.status)).toEqual([
            'read',
            'rate-limited',
            'revoked',
          ]);
        });

        then(
          'a reset unknown serializes as null, a known one as its stamp',
          () => {
            const parsed = JSON.parse(text) as {
              accounts: Array<{ windows: Array<{ resetsAt: string | null }> }>;
            };
            expect(
              parsed.accounts[0]?.windows.map((window) => window.resetsAt),
            ).toEqual([resetsAtKnown, null]);
          },
        );

        then('each row names its scopes, the grove with its outranker', () => {
          expect(
            json.accounts[0]?.scopes.map((held) => held.outrankedBy),
          ).toEqual(['ANTHROPIC_API_KEY', null]);
        });

        then('it holds no token: no token key, no oauth token value', () => {
          expect(text).not.toMatch(/"(token|accessToken|refreshToken)"/);
          expect(text).not.toContain('sk-ant-');
        });

        then('the serialized envelope matches its snapshot', () => {
          expect(json.accounts.length).toEqual(3);
          expect(asSnapClockMasked({ value: text })).toMatchSnapshot();
        });
      });
    },
  );
});
