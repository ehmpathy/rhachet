import { asRoleSlugsOfManifests } from './asRoleSlugsOfManifests';

const TEST_CASES = [
  {
    description: 'no manifest declares no slug',
    given: { manifests: [] },
    expect: { output: [] },
  },
  {
    description: 'each role of each manifest, in order',
    given: {
      manifests: [
        { roles: [{ slug: 'mechanic' }, { slug: 'architect' }] },
        { roles: [{ slug: 'driver' }] },
      ],
    },
    expect: { output: ['mechanic', 'architect', 'driver'] },
  },
];

describe('asRoleSlugsOfManifests', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(asRoleSlugsOfManifests(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
