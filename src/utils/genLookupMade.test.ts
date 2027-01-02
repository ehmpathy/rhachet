import { given, then, when } from 'test-fns';

import { genLookupMade } from './genLookupMade';

describe('genLookupMade', () => {
  given('[case1] a tally per key', () => {
    when('[t0] one key is asked for twice', () => {
      then('it is made once, and the same one comes back', () => {
        const lookup = genLookupMade({
          make: (surfer: string) => ({ surfer, waves: 0 }),
        });
        lookup.get('kai').waves += 1;
        lookup.get('kai').waves += 1;
        lookup.get('constructor').waves += 1;
        expect(lookup.all()).toEqual([
          { surfer: 'kai', waves: 2 },
          { surfer: 'constructor', waves: 1 },
        ]);
      });
    });

    when('[t1] a key has parts', () => {
      then('two with the same parts are one key', () => {
        const lookup = genLookupMade({
          make: (key: { surfer: string; spot: string }) => ({ ...key }),
        });
        const first = lookup.get({ surfer: 'kai', spot: 'reef' });
        expect(lookup.get({ surfer: 'kai', spot: 'reef' })).toBe(first);
        expect(lookup.get({ surfer: 'kai', spot: 'point' })).not.toBe(first);
        expect(lookup.all()).toHaveLength(2);
      });
    });
  });
});
