import { given, then, when } from 'test-fns';

import { asCloneAddressHuman } from './asCloneAddressHuman';
import { isCloneSelfWord } from './isCloneSelfWord';
import { isCloneSlugAddressable } from './isCloneSlugAddressable';
import { isCloneTheCaller } from './isCloneTheCaller';

const SERIAL = '0b9d4e17-2a6c-4f3b-8e5d-6c7a8b9c0d1e';

describe('isCloneSlugAddressable', () => {
  given('[case1] a slug', () => {
    const CASES = [
      { slug: 'driver', expected: true },
      { slug: 'reviewer-2', expected: true },
      { slug: 'self', expected: false },
      { slug: SERIAL, expected: false },
      { slug: '', expected: false },
    ];
    CASES.forEach((thisCase, index) =>
      when(`[t${index}] the slug is '${thisCase.slug}'`, () => {
        then(`addressable = ${thisCase.expected}`, () => {
          expect(isCloneSlugAddressable({ slug: thisCase.slug })).toEqual(
            thisCase.expected,
          );
        });
      }),
    );
  });
});

describe('asCloneAddressHuman', () => {
  given('[case1] a clone whose slug no address reads back', () => {
    when('[t0] the slug is self', () => {
      then('the address is the short serial, never @:self', () => {
        expect(asCloneAddressHuman({ slug: 'self', serial: SERIAL })).toEqual(
          '@:0b9d4e17',
        );
      });
    });
    when('[t1] the slug is a plain handle', () => {
      then('the address is the slug', () => {
        expect(asCloneAddressHuman({ slug: 'driver', serial: SERIAL })).toEqual(
          '@:driver',
        );
      });
    });
  });
});

describe('isCloneSelfWord', () => {
  given('[case1] a raw address', () => {
    const CASES = [
      { raw: '@self', expected: true },
      { raw: '@:self', expected: true },
      { raw: 'clone://self', expected: true },
      { raw: '@me', expected: true },
      { raw: 'self', expected: true },
      { raw: '@:driver', expected: false },
    ];
    CASES.forEach((thisCase, index) =>
      when(`[t${index}] the raw is '${thisCase.raw}'`, () => {
        then(`self word = ${thisCase.expected}`, () => {
          expect(isCloneSelfWord({ raw: thisCase.raw })).toEqual(
            thisCase.expected,
          );
        });
      }),
    );
  });
});

describe('isCloneTheCaller', () => {
  given('[case1] a caller serial and a clone serial', () => {
    when('[t0] they match', () => {
      then('the clone is the caller', () => {
        expect(
          isCloneTheCaller({ callerSerial: SERIAL, cloneSerial: SERIAL }),
        ).toEqual(true);
      });
    });
    when('[t1] they differ', () => {
      then('the clone is not the caller', () => {
        expect(
          isCloneTheCaller({ callerSerial: 'other', cloneSerial: SERIAL }),
        ).toEqual(false);
      });
    });
    when('[t2] the caller serial is absent', () => {
      then('the clone is not the caller', () => {
        expect(
          isCloneTheCaller({ callerSerial: null, cloneSerial: SERIAL }),
        ).toEqual(false);
      });
    });
  });
});
