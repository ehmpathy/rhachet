import { given, then, when } from 'test-fns';

import { asMechSockPairKey } from './asMechSockPairKey';

const SERIAL = '0b5e55ed-0000-4000-8000-000000000000';

describe('asMechSockPairKey', () => {
  given('[case1] one trigg, for the tree and for a clone', () => {
    when('[t0] each is named', () => {
      then('the two differ, and one pair has one name', () => {
        const ofTree = { trigg8: 'aaaaaaaa', clone: null };
        const ofClone = { trigg8: 'aaaaaaaa', clone: SERIAL };
        expect(asMechSockPairKey(ofTree)).toEqual('aaaaaaaa tree');
        expect(asMechSockPairKey(ofClone)).toEqual(`aaaaaaaa ${SERIAL}`);
        expect(asMechSockPairKey({ ...ofTree })).toEqual(
          asMechSockPairKey(ofTree),
        );
      });
    });
  });
});
