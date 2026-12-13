import { asAmbientRoleRefs } from './asAmbientRoleRefs';

const TEST_CASES = [
  {
    description: 'keeps every package ref, recorded or not',
    given: {
      refsLinked: [
        { repo: 'ehmpathy', role: 'mechanic' },
        { repo: 'bhrain', role: 'driver' },
      ],
      rolesRecorded: ['mechanic'],
    },
    expect: {
      output: [
        { repo: 'ehmpathy', role: 'mechanic' },
        { repo: 'bhrain', role: 'driver' },
      ],
    },
  },
  {
    description: 'keeps a .this ref the record names, drops one it does not',
    given: {
      refsLinked: [
        { repo: '.this', role: 'any' },
        { repo: '.this', role: 'persona.carol' },
        { repo: 'ehmpathy', role: 'mechanic' },
      ],
      rolesRecorded: ['any', 'mechanic'],
    },
    expect: {
      output: [
        { repo: '.this', role: 'any' },
        { repo: 'ehmpathy', role: 'mechanic' },
      ],
    },
  },
  {
    description:
      'a recorded role with no link is omitted, so a failed link after the record write boots no ghost',
    given: {
      refsLinked: [
        { repo: '.this', role: 'any' },
        { repo: 'ehmpathy', role: 'mechanic' },
      ],
      rolesRecorded: ['any', 'mechanic', 'architect'],
    },
    expect: {
      output: [
        { repo: '.this', role: 'any' },
        { repo: 'ehmpathy', role: 'mechanic' },
      ],
    },
  },
  {
    description: 'keeps a .this ref that shadows a recorded package slug',
    given: {
      refsLinked: [{ repo: '.this', role: 'mechanic' }],
      rolesRecorded: ['mechanic'],
    },
    expect: { output: [{ repo: '.this', role: 'mechanic' }] },
  },
  {
    description:
      'keeps .this/any though the record lacks it — a role=any created after the last init boots at once (F27)',
    given: {
      refsLinked: [
        { repo: '.this', role: 'any' },
        { repo: '.this', role: 'persona.carol' },
        { repo: 'ehmpathy', role: 'mechanic' },
      ],
      rolesRecorded: ['mechanic'],
    },
    expect: {
      output: [
        { repo: '.this', role: 'any' },
        { repo: 'ehmpathy', role: 'mechanic' },
      ],
    },
  },
  {
    description: 'an empty record keeps the package refs and .this/any alone',
    given: {
      refsLinked: [
        { repo: '.this', role: 'any' },
        { repo: '.this', role: 'persona.carol' },
        { repo: 'ehmpathy', role: 'mechanic' },
      ],
      rolesRecorded: [],
    },
    expect: {
      output: [
        { repo: '.this', role: 'any' },
        { repo: 'ehmpathy', role: 'mechanic' },
      ],
    },
  },
];

describe('asAmbientRoleRefs', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(asAmbientRoleRefs(thisCase.given)).toEqual(thisCase.expect.output);
    }),
  );
});
