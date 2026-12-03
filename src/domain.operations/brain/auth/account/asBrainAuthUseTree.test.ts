import { given, then, when } from 'test-fns';

import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { asBrainAuthUseTree } from './asBrainAuthUseTree';

const grove = new BrainAuthScope({ kind: 'grove', ref: null });
const driver2 = new BrainAuthScope({ kind: 'clone', ref: 'driver2' });

describe('asBrainAuthUseTree', () => {
  given(
    '[case1] a move at grove, with two live clones (case=3, case=7)',
    () => {
      when('[t0] the tree is rendered', () => {
        const tree = asBrainAuthUseTree({
          outcome: 'landed',
          scope: grove,
          before: { email: 'a@example.com', orgId: 'org-a', via: grove },
          after: { email: 'b@example.com', orgId: 'org-b', via: grove },
          owner: null,
          clonesLive: ['@:driver1', '@:reviewer'],
          warns: [],
        });
        then(
          'it shows the compare by email and org, each with its scope',
          () => {
            expect(tree).toContain(
              '├─ before = a@example.com (org org-a) via grove',
            );
            expect(tree).toContain(
              '├─ after = b@example.com (org org-b) via grove',
            );
          },
        );
        then(
          'it names each live clone as on a@ until its next spawn, with no risk warn',
          () => {
            expect(tree).toContain(
              '├─ live clones in this repo, on a@example.com until their next spawn',
            );
            expect(tree).toContain('│  └─ @:reviewer');
            expect(tree).not.toContain('risk');
          },
        );
        then('it ends landed, read back from the scope', () => {
          expect(tree).toContain('└─ landed, read back from grove');
          expect(tree).toContain(
            'a revoked token lands too; rhx brains auth get reads it live',
          ); // case=5 [t2]
        });
        then('the tree matches its snapshot', () => {
          expect(tree.startsWith('🧠 brains auth use --scope ')).toEqual(true);
          expect(tree).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case2] a move at a clone scope, before read via the grove (case=4 [t0])',
    () => {
      when('[t0] the tree is rendered', () => {
        const tree = asBrainAuthUseTree({
          outcome: 'landed',
          scope: driver2,
          before: { email: 'a@example.com', orgId: null, via: grove },
          after: { email: 'c@example.com', orgId: 'org-c', via: driver2 },
          owner: null,
          clonesLive: [],
          warns: [],
        });
        then('the header names the clone, and each side its scope', () => {
          expect(tree.split('\n')[0]).toEqual(
            '🧠 brains auth use --scope @:driver2',
          );
          expect(tree).toContain(
            '├─ before = a@example.com (org unknown) via grove',
          );
          expect(tree).toContain(
            '├─ after = c@example.com (org org-c) via clone @:driver2',
          );
          expect(tree).toContain('├─ live clones in this repo = none seen');
        });
        then('the tree matches its snapshot', () => {
          expect(tree.startsWith('🧠 brains auth use --scope ')).toEqual(true);
          expect(tree).toMatchSnapshot();
        });
      });
    },
  );

  given('[case3] a use of the account the scope already holds', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthUseTree({
        outcome: 'unchanged',
        scope: grove,
        before: { email: 'b@example.com', orgId: 'org-b', via: grove },
        after: { email: 'b@example.com', orgId: 'org-b', via: grove },
        owner: 'ehmpath',
        clonesLive: ['@:driver1'],
        warns: [],
      });
      then('it shows only after, and says unchanged', () => {
        expect(tree).not.toContain('before =');
        expect(tree).not.toContain('live clones');
        expect(tree).toContain('└─ unchanged, grove already uses this account');
      });
      then('the tree matches its snapshot', () => {
        expect(tree.startsWith('🧠 brains auth use --scope ')).toEqual(true);
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given('[case3b] the first use at a scope that held none', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthUseTree({
        outcome: 'landed',
        scope: grove,
        before: null,
        after: { email: 'a@example.com', orgId: 'org-a', via: grove },
        owner: null,
        clonesLive: [],
        warns: [],
      });
      then('before reads none, and the live clones branch is left out', () => {
        expect(tree).toContain('├─ before = none');
        expect(tree).not.toContain('live clones');
        expect(tree).toContain('└─ landed, read back from grove');
      });
      then('the tree matches its snapshot', () => {
        expect(tree.startsWith('🧠 brains auth use --scope ')).toEqual(true);
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given('[case4] a move onto an account near lapse, its week capped', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthUseTree({
        outcome: 'landed',
        scope: grove,
        before: { email: 'a@example.com', orgId: 'org-a', via: grove },
        after: { email: 'c@example.com', orgId: 'org-c', via: grove },
        owner: null,
        clonesLive: [],
        warns: [
          'the token lapses 2026-12-01; renew with rhx brains auth set --account c@example.com',
          'the week was capped at the last read, until 2026-11-15; a clone on it waits for that reset',
        ],
      });
      then('each warn sits above the verdict, which still says landed', () => {
        const lines = tree.split('\n');
        const verdictIndex = lines.findIndex((line) =>
          line.includes('└─ landed'),
        );
        const warnIndex = lines.findIndex((line) =>
          line.includes('🟡 the token lapses 2026-12-01'),
        );
        expect(warnIndex).toBeGreaterThan(-1);
        expect(warnIndex).toBeLessThan(verdictIndex);
        expect(tree).toContain('🟡 the week was capped at the last read');
      });
      then('the tree matches its snapshot', () => {
        expect(tree.startsWith('🧠 brains auth use --scope ')).toEqual(true);
        expect(tree).toMatchSnapshot();
      });
    });
  });
});
