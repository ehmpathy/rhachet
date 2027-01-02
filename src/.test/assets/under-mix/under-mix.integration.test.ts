import { given, then, when } from 'test-fns';

/**
 * .what = a fixture of one integration test, beside a unit test in the same dir
 * .why = the test.under-unit-config skill suite runs `--under` on this dir and snaps the report
 *        envelope: one suite must run, the integration one, and the unit one must not
 * .note = do not add, remove, or rename a test here; that reddens the skill suite by design
 */
describe('underMix.integration', () => {
  given('[case1] the integration test', () => {
    when('[t0] it is run', () => {
      then('it is true', () => {
        expect(1).toEqual(1);
      });
    });
  });
});
