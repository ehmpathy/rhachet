import { getAllRoleSpecifiersToUnlink } from './getAllRoleSpecifiersToUnlink';

const TEST_CASES = [
  {
    description: 'a linked package role the record does not name is unlinked',
    given: {
      rolesRecorded: ['any', 'mechanic'],
      refsLinked: [
        { repo: 'ehmpathy', role: 'mechanic' },
        { repo: 'bhrain', role: 'driver' },
      ],
      hasPackageErrors: false,
    },
    expect: { output: ['bhrain/driver'] },
  },
  {
    description: 'a broken install unlinks naught',
    given: {
      rolesRecorded: ['any'],
      refsLinked: [{ repo: 'bhrain', role: 'driver' }],
      hasPackageErrors: true,
    },
    expect: { output: [] },
  },
];

describe('getAllRoleSpecifiersToUnlink', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(getAllRoleSpecifiersToUnlink(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
