import { isRoleAlwaysAmbient } from './isRoleAlwaysAmbient';

const TEST_CASES = [
  { description: 'any is always ambient', slug: 'any', expected: true },
  { description: 'a lens role is not', slug: 'persona.carol', expected: false },
  { description: 'a package role is not', slug: 'mechanic', expected: false },
  { description: 'an empty slug is not', slug: '', expected: false },
  { description: 'a near name is not', slug: 'any.lens', expected: false },
];

describe('isRoleAlwaysAmbient', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(isRoleAlwaysAmbient({ slug: thisCase.slug })).toEqual(
        thisCase.expected,
      );
    }),
  );
});
