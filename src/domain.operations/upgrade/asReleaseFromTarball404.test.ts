import { asReleaseFromTarball404 } from './asReleaseFromTarball404';

const TEST_CASES = [
  {
    description: 'pnpm tarball 404 names its release',
    given: {
      output:
        'ERR_PNPM_FETCH_404  GET https://registry.npmjs.org/rhachet/-/rhachet-1.55.3.tgz: Not Found - 404',
    },
    expect: { release: 'rhachet@1.55.3' },
  },
  {
    description: 'npm tarball 404 names its release',
    given: {
      output:
        'npm error 404 Not Found - GET https://registry.npmjs.org/rhachet/-/rhachet-1.56.0.tgz',
    },
    expect: { release: 'rhachet@1.56.0' },
  },
  {
    description: 'a scoped package keeps its scope',
    given: {
      output:
        'ERR_PNPM_FETCH_404  GET https://registry.npmjs.org/@ehmpathy/rhachet/-/rhachet-2.0.1.tgz: Not Found - 404',
    },
    expect: { release: '@ehmpathy/rhachet@2.0.1' },
  },
  {
    description: 'a packument 404 names no release',
    given: {
      output:
        'ERR_PNPM_FETCH_404  GET https://registry.npmjs.org/rhachett: Not Found - 404',
    },
    expect: { release: null },
  },
  {
    description: 'a tarball url quoted outside a 404 banner names no release',
    given: {
      output: 'fetched https://registry.npmjs.org/rhachet/-/rhachet-1.55.3.tgz',
    },
    expect: { release: null },
  },
  {
    description: 'empty output names no release',
    given: { output: '' },
    expect: { release: null },
  },
];

describe('asReleaseFromTarball404', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const release = asReleaseFromTarball404({
        output: thisCase.given.output,
      });
      expect(release).toEqual(thisCase.expect.release);
    }),
  );
});
