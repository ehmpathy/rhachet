import { given, then, when } from 'test-fns';

/**
 * .what = a fixture of one unit test, beside an integration test in the same dir
 * .why = the test.under-unit-config skill suite runs `--under` on this dir, and this test must
 *        not run: the two counts of the report tell if it did
 * .note = do not add, remove, or rename a test here; that reddens the skill suite by design
 */
describe('underMix', () => {
  given('[case1] the unit test', () => {
    when('[t0] it is run', () => {
      then('it is true', () => {
        expect(1).toEqual(1);
      });
    });
  });
});
