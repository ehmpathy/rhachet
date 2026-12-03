import { given, then, when } from 'test-fns';

import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { asBrainAuthUseJson } from './asBrainAuthUseJson';

const grove = new BrainAuthScope({ kind: 'grove', ref: null });

describe('asBrainAuthUseJson', () => {
  given('[case1] a move at grove (case=10 [t1])', () => {
    when('[t0] the envelope is built', () => {
      const json = asBrainAuthUseJson({
        outcome: 'landed',
        scope: grove,
        before: { email: 'a@example.com', orgId: 'org-a', via: grove },
        after: { email: 'b@example.com', orgId: 'org-b', via: grove },
        owner: null,
        clonesLive: ['@:driver1'],
        warns: [],
      });
      then('it holds before, after, landed, and the scope', () => {
        expect(json.before?.email).toEqual('a@example.com');
        expect(json.after.email).toEqual('b@example.com');
        expect(json.landed).toEqual(true);
        expect(json.scope).toEqual(grove);
        expect(json.clonesLive).toEqual(['@:driver1']);
      });
      then('the envelope matches its snapshot', () => {
        expect(json.scope).toEqual(grove);
        expect(json).toMatchSnapshot();
      });
    });
  });

  given('[case2] an unchanged use (case=10 [t3])', () => {
    when('[t0] the envelope is built', () => {
      const json = asBrainAuthUseJson({
        outcome: 'unchanged',
        scope: grove,
        before: { email: 'b@example.com', orgId: 'org-b', via: grove },
        after: { email: 'b@example.com', orgId: 'org-b', via: grove },
        owner: null,
        clonesLive: ['@:driver1'],
        warns: [],
      });
      then('it names no live clones, since naught moved', () => {
        expect(json.outcome).toEqual('unchanged');
        expect(json.clonesLive).toEqual([]);
      });
      then('the envelope matches its snapshot', () => {
        expect(json.landed).toEqual(true); // the target is in place, though naught moved
        expect(json).toMatchSnapshot();
      });
    });
  });

  given('[case3] the first use at a scope that held none', () => {
    when('[t0] the envelope is built', () => {
      const json = asBrainAuthUseJson({
        outcome: 'landed',
        scope: grove,
        before: null,
        after: { email: 'a@example.com', orgId: 'org-a', via: grove },
        owner: null,
        clonesLive: [],
        warns: [],
      });
      then('before is null, and the move landed', () => {
        expect(json.before).toEqual(null);
        expect(json.after.email).toEqual('a@example.com');
        expect(json.landed).toEqual(true);
      });
      then('the envelope matches its snapshot', () => {
        expect(json.before).toEqual(null);
        expect(json).toMatchSnapshot();
      });
    });
  });
});
