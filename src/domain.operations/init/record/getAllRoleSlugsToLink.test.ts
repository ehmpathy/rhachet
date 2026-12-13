import { getAllRoleSlugsToLink } from './getAllRoleSlugsToLink';

const TEST_CASES = [
  {
    description: 'a recorded package role not yet linked is linked',
    given: {
      rolesRecorded: ['any', 'mechanic'],
      slugsInstalled: ['mechanic'],
      refsLinked: [],
    },
    expect: { output: ['mechanic'] },
  },
  {
    description: 'a recorded package role already linked is skipped',
    given: {
      rolesRecorded: ['mechanic'],
      slugsInstalled: ['mechanic'],
      refsLinked: [{ repo: 'ehmpathy', role: 'mechanic' }],
    },
    expect: { output: [] },
  },
  {
    description: 'a .this role, which no package installs, is never linked',
    given: {
      rolesRecorded: ['any', 'persona.carol'],
      slugsInstalled: ['mechanic'],
      refsLinked: [],
    },
    expect: { output: [] },
  },
];

describe('getAllRoleSlugsToLink', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(getAllRoleSlugsToLink(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
