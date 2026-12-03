import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { genSampleBrainAuthAccount } from '@src/.test/assets/genSampleBrainAuthAccount';
import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { asBrainAuthSetTree } from './asBrainAuthSetTree';

const key = '@all.all.BRAINS_AUTH__OF__CLAUDE_CODE_OAUTH_TOKEN';
const lapsesAt = asIsoTimeStamp('2027-11-23T00:00:00.000Z');

describe('asBrainAuthSetTree', () => {
  given('[case1] a new account parked', () => {
    when('[t0] the provider named its org and plan', () => {
      const tree = asBrainAuthSetTree({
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
      then(
        'it names the account, its org, plan, key, lapse, and the outcome',
        () => {
          expect(tree).toContain('├─ one@example.com');
          expect(tree).toContain('├─ org = org-one');
          expect(tree).toContain('├─ plan = claude_max');
          expect(tree).toContain(`├─ key = ${key}`);
          expect(tree).toContain('└─ token lapses 2027-11-23');
          expect(tree).toContain('├─ stored');
          expect(tree).toContain(
            '└─ next = rhx brains auth use --account one@example.com --scope grove',
          );
        },
      );
      then('the owner reads default, the caller own keyrack', () => {
        expect(tree.split('\n')[1]).toEqual('   ├─ owner = default');
      });
      then('the tree matches its snapshot', () => {
        expect(tree.split('\n')[0]).toEqual('🧠 brains auth set');
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given('[case2] an account renewed, held at the grove and one clone', () => {
    when('[t0] the outcome is renewed', () => {
      const tree = asBrainAuthSetTree({
        brainCliFound: true,
        account: genSampleBrainAuthAccount({ email: 'two@example.com' }),
        plan: null,
        lapsesAt,
        outcome: 'renewed',
        scopesRenewed: [
          new BrainAuthScope({ kind: 'grove', ref: null }),
          new BrainAuthScope({ kind: 'clone', ref: 'reviewer' }),
        ],
        owner: 'ehmpath',
        key,
      });
      then(
        'it reports renewed with the new lapse, and each scope rewritten',
        () => {
          expect(tree).toContain('├─ renewed · lapses 2027-11-23');
          expect(tree).toContain('│  ├─ grove');
          expect(tree).toContain('│  └─ clone @:reviewer');
          expect(tree).toContain('org = unknown');
          expect(tree).toContain('plan = unknown');
        },
      );
      then('the tree matches its snapshot', () => {
        expect(tree.split('\n')[0]).toEqual('🧠 brains auth set');
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given('[case3] an account parked on a box with no brain cli (D10)', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthSetTree({
        brainCliFound: false,
        account: genSampleBrainAuthAccount({ email: 'one@example.com' }),
        plan: 'claude_max',
        lapsesAt,
        outcome: 'stored',
        scopesRenewed: [],
        owner: null,
        key,
      });
      then(
        'it notes no clone can spend the token until the cli is installed',
        () => {
          expect(tree).toContain('├─ stored');
          expect(tree).toContain('no claude cli on PATH');
          expect(tree).toContain('pnpm add -g @anthropic-ai/claude-code');
          expect(tree).toMatchSnapshot();
        },
      );
    });
  });
});
