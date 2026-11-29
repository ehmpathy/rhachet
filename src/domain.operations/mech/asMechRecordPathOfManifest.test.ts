import { then } from 'test-fns';

import { asMechRecordPathOfManifest } from './asMechRecordPathOfManifest';

const TEST_CASES = [
  {
    description: 'a manifest path swaps its suffix for .mech',
    manifestPath: '.claude/hooks.dispatch.manifest',
    expect: '.claude/hooks.dispatch.mech',
  },
  {
    description: 'a bare file name works too',
    manifestPath: 'x.manifest',
    expect: 'x.mech',
  },
  {
    description: 'a path with no manifest suffix gains .mech',
    manifestPath: '.claude/hooks.dispatch',
    expect: '.claude/hooks.dispatch.mech',
  },
  {
    description: 'only the last suffix is cut',
    manifestPath: 'a.manifest/b.manifest',
    expect: 'a.manifest/b.mech',
  },
  {
    description: 'a manifest word mid-name is kept',
    manifestPath: 'a.manifest.bak',
    expect: 'a.manifest.bak.mech',
  },
  {
    description: 'an empty path yields the bare suffix',
    manifestPath: '',
    expect: '.mech',
  },
];

describe('asMechRecordPathOfManifest', () => {
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        asMechRecordPathOfManifest({ manifestPath: thisCase.manifestPath }),
      ).toEqual(thisCase.expect);
    }),
  );
});
