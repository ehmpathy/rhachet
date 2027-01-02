import { genTempDir, given, then, when } from 'test-fns';

import { ContextCli } from '@src/domain.objects/ContextCli';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllRoleFociOfPrepareRhachet } from './getAllRoleFociOfPrepareRhachet';

/**
 * .what = the foci read from a dir whose `package.json` has this text, or has none where null
 */
const getFociOfPackageText = (input: { text: string | null }) => {
  const dir = genTempDir({ slug: 'getAllRoleFociOfPrepareRhachet' });
  if (input.text !== null) writeFileSync(join(dir, 'package.json'), input.text);
  return getAllRoleFociOfPrepareRhachet(
    {},
    new ContextCli({ cwd: dir, gitroot: dir }),
  );
};

const asPackageText = (command: string) =>
  JSON.stringify({ scripts: { 'prepare:rhachet': command } });

const BOTH = [
  { role: 'mechanic', subject: 'flow' },
  { role: 'ehmpathy/architect', subject: 'arch' },
];

const TEST_CASES = [
  {
    label: '[case1] the space form, beside a whole role',
    text: asPackageText(
      'rhachet init --hooks --roles mechanic::flow driver ehmpathy/architect::arch',
    ),
    foci: BOTH,
  },
  {
    label: '[case2] the comma form',
    text: asPackageText(
      'rhachet init --roles mechanic::flow,ehmpathy/architect::arch',
    ),
    foci: BOTH,
  },
  {
    label: '[case3] the inline form, with sigils',
    text: asPackageText(
      'rhachet init --roles=+mechanic::flow,+ehmpathy/architect::arch && echo done',
    ),
    foci: BOTH,
  },
  {
    label: '[case4] a replay of whole roles',
    text: asPackageText('rhachet init --roles mechanic'),
    foci: [],
  },
  { label: '[case5] no replay', text: '{ "name": "surf" }', foci: [] },
  { label: '[case6] no package.json', text: null, foci: [] },
  { label: '[case7] a package.json that is no json', text: '{ oops', foci: [] },
];

describe('getAllRoleFociOfPrepareRhachet', () => {
  TEST_CASES.forEach((thisCase) =>
    given(thisCase.label, () => {
      when('[t0] its foci are read', () => {
        then(`it names ${thisCase.foci.length}`, () => {
          expect(getFociOfPackageText({ text: thisCase.text })).toEqual(
            thisCase.foci,
          );
        });
      });
    }),
  );
});
