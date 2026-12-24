import { given, then } from 'test-fns';

import { asCloneAddressCanonical } from './asCloneAddressCanonical';

const serial = '49b41f88-0000-4000-8000-000000000000';

describe('asCloneAddressCanonical', () => {
  given('[case1] a named clone', () => {
    then('the address is its slug', () => {
      expect(asCloneAddressCanonical({ slug: 'seat', serial })).toEqual(
        '@:seat',
      );
    });
  });

  given('[case2] a slugless clone', () => {
    then('the address is its FULL serial, never the short one', () => {
      expect(asCloneAddressCanonical({ slug: null, serial })).toEqual(
        `@:${serial}`,
      );
    });
  });
});
