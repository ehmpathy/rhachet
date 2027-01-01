import { given, then, when } from 'test-fns';

import { asRoleRefsOfTokens } from './asRoleRefsOfTokens';

const REFS = [
  { repo: '.this', role: 'any' },
  { repo: 'surfschool', role: 'surfer' },
  { repo: 'surfschool', role: 'diver' },
  { repo: 'reefschool', role: 'diver' },
];

describe('asRoleRefsOfTokens', () => {
  given('[case1] a token that names its repo', () => {
    when('[t0] the refs are made', () => {
      then('it is that role, with no look at the refs', () => {
        expect(
          asRoleRefsOfTokens({ tokens: ['waveschool/paddler'], refs: REFS }),
        ).toEqual([{ repo: 'waveschool', role: 'paddler' }]);
      });
    });
  });

  given('[case2] a token that names a focus too', () => {
    when('[t0] the refs are made', () => {
      then('the focus is dropped, and the role is kept', () => {
        expect(
          asRoleRefsOfTokens({
            tokens: ['surfschool/surfer::waves'],
            refs: REFS,
          }),
        ).toEqual([{ repo: 'surfschool', role: 'surfer' }]);
      });
    });
  });

  given('[case3] a bare slug that one ref has', () => {
    when('[t0] the refs are made', () => {
      then('it is that ref', () => {
        expect(asRoleRefsOfTokens({ tokens: ['surfer'], refs: REFS })).toEqual([
          { repo: 'surfschool', role: 'surfer' },
        ]);
      });
    });
  });

  given('[case4] a bare slug that two refs have', () => {
    when('[t0] the refs are made', () => {
      then('it has no address, and is left out', () => {
        expect(asRoleRefsOfTokens({ tokens: ['diver'], refs: REFS })).toEqual(
          [],
        );
      });
    });
  });

  given('[case5] a bare slug that no ref has', () => {
    when('[t0] the refs are made', () => {
      then('it has no address, and is left out', () => {
        expect(asRoleRefsOfTokens({ tokens: ['ghost'], refs: REFS })).toEqual(
          [],
        );
      });
    });
  });

  given('[case6] a mix of tokens, in an order', () => {
    when('[t0] the refs are made', () => {
      then('each that has an address is kept, in that order', () => {
        expect(
          asRoleRefsOfTokens({
            tokens: ['surfer', 'ghost', 'reefschool/diver', 'diver'],
            refs: REFS,
          }),
        ).toEqual([
          { repo: 'surfschool', role: 'surfer' },
          { repo: 'reefschool', role: 'diver' },
        ]);
      });
    });
  });

  given('[case7] no token', () => {
    when('[t0] the refs are made', () => {
      then('there are none', () => {
        expect(asRoleRefsOfTokens({ tokens: [], refs: REFS })).toEqual([]);
      });
    });
  });
});
