import { given, then, when } from 'test-fns';

import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { asBrainAuthDelTree } from './asBrainAuthDelTree';

describe('asBrainAuthDelTree', () => {
  given('[case1] a plan to forget a parked account', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthDelTree({
        owner: null,
        mode: 'plan',
        email: 'd@example.com',
        outcome: 'planned',
        forgets: ['keyrack', 'record'],
        sweeps: [],
      });

      then(
        'it names what would be forgotten, and the apply that forgets it',
        () => {
          expect(tree).toContain('would forget');
          expect(tree).toContain('plan, naught written');
          expect(tree).toContain('rerun with --mode apply');
          expect(tree).toMatchSnapshot();
        },
      );
    });
  });

  given('[case2] an apply that forgot the account', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthDelTree({
        owner: 'ehmpath',
        mode: 'apply',
        email: 'd@example.com',
        outcome: 'forgotten',
        forgets: ['keyrack', 'record'],
        sweeps: [],
      });

      then(
        'it names what was forgotten, and that the token was not revoked',
        () => {
          expect(tree).toContain('forgot');
          expect(tree).toContain('not revoked at the provider');
          expect(tree).toMatchSnapshot();
        },
      );
    });
  });

  given('[case3] an account never parked', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asBrainAuthDelTree({
        owner: null,
        mode: 'apply',
        email: 'z@example.com',
        outcome: 'absent',
        forgets: [],
        sweeps: [],
      });

      then('it reads absent', () => {
        expect(tree).toContain('absent, naught to forget');
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given(
    '[case4] a plan whose account sits at a gone checkout (case=13)',
    () => {
      when('[t0] the tree is rendered', () => {
        const tree = asBrainAuthDelTree({
          owner: null,
          mode: 'plan',
          email: 'c@example.com',
          outcome: 'planned',
          forgets: ['keyrack', 'record'],
          sweeps: [new BrainAuthScope({ kind: 'tree', ref: '/gone/checkout' })],
        });

        then(
          'it names the stale copy beside the keyrack and the record',
          () => {
            expect(tree).toContain(
              'stale copy at tree /gone/checkout (absent)',
            );
            expect(tree).toMatchSnapshot();
          },
        );
      });
    },
  );
});
