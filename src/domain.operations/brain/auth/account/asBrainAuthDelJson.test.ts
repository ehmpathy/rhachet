import { given, then, when } from 'test-fns';

import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { asBrainAuthDelJson } from './asBrainAuthDelJson';

describe('asBrainAuthDelJson', () => {
  given('[case1] an account forgotten, with one stale holder swept', () => {
    when('[t0] the envelope is built and serialized', () => {
      const json = asBrainAuthDelJson({
        owner: 'ehmpath',
        mode: 'apply',
        email: 'd@example.com',
        outcome: 'forgotten',
        forgets: ['keyrack', 'record'],
        sweeps: [new BrainAuthScope({ kind: 'tree', ref: '/gone/checkout' })],
      });
      const text = JSON.stringify(json, null, 2);

      then('it names the account, the mode, the outcome, and what went', () => {
        expect(Object.keys(json).sort()).toEqual([
          'email',
          'forgets',
          'mode',
          'outcome',
          'owner',
          'sweeps',
        ]);
        expect(json.outcome).toEqual('forgotten');
        expect(json.forgets).toEqual(['keyrack', 'record']);
        expect(json.sweeps.map((scope) => scope.kind)).toEqual(['tree']);
      });

      then('it holds no token', () => {
        expect(text).not.toMatch(/"(token|accessToken|refreshToken)"/);
      });

      then('the serialized envelope matches its snapshot', () => {
        expect(JSON.parse(text)).toEqual(json);
        expect(text).toMatchSnapshot();
      });
    });
  });

  given('[case2] a plan for an account not parked', () => {
    when('[t0] the envelope is built', () => {
      const json = asBrainAuthDelJson({
        owner: null,
        mode: 'plan',
        email: 'z@example.com',
        outcome: 'absent',
        forgets: [],
        sweeps: [],
      });

      then('it reads absent, with naught to forget or sweep', () => {
        expect(json).toEqual({
          owner: null,
          mode: 'plan',
          email: 'z@example.com',
          outcome: 'absent',
          forgets: [],
          sweeps: [],
        });
      });
    });
  });
});
