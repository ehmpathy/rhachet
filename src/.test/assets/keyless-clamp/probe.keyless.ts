import { then } from 'test-fns';

/**
 * .what = a probe suite that reads no api key
 * .why = the keyless clamp runs it under the real integration tier, on a host where every test
 *        key is absent. a tier that sources keys per suite lets it pass; a tier that demands the
 *        whole manifest halts it before this line runs
 */
then('a suite that reads no key runs', () => {
  expect(1 + 1).toEqual(2);
});
