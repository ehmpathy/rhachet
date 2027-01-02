import { genTempDir, given, then, when } from 'test-fns';

import { daoMechSockPairBatch } from '.';

describe('daoMechSockPairBatch', () => {
  given('[case1] two pairs of one trigg', () => {
    const runtime = genTempDir({ slug: 'dao-pair-batch' });
    const ofTree = { runtime, trigg8: 'aaaaaaaa', clone: null };
    const ofClone = {
      ...ofTree,
      clone: '1a2b3c4d-0000-4000-8000-000000000001',
    };

    when('[t0] neither ever had an invocation', () => {
      then('there is no event', () => {
        expect(daoMechSockPairBatch.get.one(ofTree)).toEqual([]);
      });
    });

    when('[t1] one has, twice', () => {
      then('the last one’s events are there, and its peer has none', () => {
        for (const exids of [
          ['gh:1', 'gh:2'],
          ['a\nb', 'gh:3'],
        ])
          daoMechSockPairBatch.set.upsert({ ...ofTree, exids });
        expect(daoMechSockPairBatch.get.one(ofTree)).toEqual(['a\nb', 'gh:3']);
        expect(daoMechSockPairBatch.get.one(ofClone)).toEqual([]);
      });
    });
  });
});
