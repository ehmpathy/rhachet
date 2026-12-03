import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asSnapClockMasked } from '@src/.test/assets/asSnapClockMasked';
import { genSampleBrainAuthAccount } from '@src/.test/assets/genSampleBrainAuthAccount';
import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { asBrainAuthSetJson } from './asBrainAuthSetJson';

const key = '@all.all.BRAINS_AUTH__OF__CLAUDE_CODE_OAUTH_TOKEN';
const lapsesAt = asIsoTimeStamp('2027-11-23T00:00:00.000Z');

describe('asBrainAuthSetJson', () => {
  given('[case1] a new account parked', () => {
    when('[t0] the envelope is built', () => {
      const json = asBrainAuthSetJson({
        brainCliFound: true,
        account: genSampleBrainAuthAccount({
          email: 'one@example.com',
          orgId: 'org-one',
        }),
        plan: 'claude_max',
        lapsesAt,
        outcome: 'stored',
        scopesRenewed: [],
        owner: null,
        key,
      });
      then('it names the account, plan, lapse, outcome, owner, and key', () => {
        expect(json.account.email).toEqual('one@example.com');
        expect(json.plan).toEqual('claude_max');
        expect(json.tokenLapsesAt).toEqual(lapsesAt);
        expect(json.outcome).toEqual('stored');
        expect(json.owner).toBeNull();
        expect(json.key).toEqual(key);
      });
      then('it holds no token', () => {
        expect(Object.keys(json).sort()).toEqual([
          'account',
          'brainCliFound',
          'key',
          'outcome',
          'owner',
          'plan',
          'scopesRenewed',
          'tokenLapsesAt',
        ]);
      });
      then('the envelope matches its snapshot', () => {
        expect(json.key).toEqual(key);
        expect(asSnapClockMasked({ value: json })).toMatchSnapshot();
      });
    });
  });

  given('[case2] an account renewed at the grove', () => {
    when('[t0] the envelope is built', () => {
      const json = asBrainAuthSetJson({
        brainCliFound: true,
        account: genSampleBrainAuthAccount({ email: 'two@example.com' }),
        plan: null,
        lapsesAt,
        outcome: 'renewed',
        scopesRenewed: [new BrainAuthScope({ kind: 'grove', ref: null })],
        owner: 'ehmpath',
        key,
      });
      then('it reads renewed, with the grove rewritten', () => {
        expect(json.outcome).toEqual('renewed');
        expect(json.scopesRenewed).toEqual([
          new BrainAuthScope({ kind: 'grove', ref: null }),
        ]);
      });
      then('the envelope matches its snapshot', () => {
        expect(json.key).toEqual(key);
        expect(asSnapClockMasked({ value: json })).toMatchSnapshot();
      });
    });
  });
});
