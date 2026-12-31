import { genTempDir, given, then, when } from 'test-fns';

import { daoMechSockPairAsk } from '.';

describe('daoMechSockPairAsk', () => {
  given('[case1] two pairs of one trigg', () => {
    const runtime = genTempDir({ slug: 'dao-pair-ask' });
    const ofTree = { trigg8: 'aaaaaaaa', clone: null };
    const ofClone = {
      ...ofTree,
      clone: '1a2b3c4d-0000-4000-8000-000000000001',
    };

    when('[t0] no one has asked', () => {
      then('there is no word', () => {
        expect(daoMechSockPairAsk.get.all({ runtime }).of(ofTree)).toEqual(
          null,
        );
      });
    });

    when('[t1] one is asked about, twice', () => {
      then('its last word is there, and its peer has none', () => {
        const before = daoMechSockPairAsk.get.all({ runtime });
        for (const word of ['one', 'two'])
          daoMechSockPairAsk.set.upsert({ runtime, ...ofTree, word });
        const words = daoMechSockPairAsk.get.all({ runtime });
        expect(words.of(ofTree)).toEqual('two');
        expect(words.of(ofClone)).toEqual(null);

        // what was read before an ask knows of none
        expect(before.of(ofTree)).toEqual(null);
      });
    });
  });
});
