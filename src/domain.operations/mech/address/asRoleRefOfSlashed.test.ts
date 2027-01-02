import { asRoleRefOfSlashed } from './asRoleRefOfSlashed';

const CASES = [
  { slashed: '.this/any', expect: { repo: '.this', role: 'any' } },
  { slashed: 'any', expect: null },
  { slashed: '/any', expect: null },
  { slashed: '.this/', expect: null },
  { slashed: '.this/any/more', expect: null },
  { slashed: '.this/any role', expect: null },
];

describe('asRoleRefOfSlashed', () => {
  CASES.forEach(({ slashed, expect: expected }) =>
    it(`'${slashed}'`, () =>
      expect(asRoleRefOfSlashed({ slashed })).toEqual(expected)),
  );
});
