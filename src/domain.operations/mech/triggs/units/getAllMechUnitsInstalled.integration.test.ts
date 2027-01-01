import { genTempDir, given, then, when } from 'test-fns';

import {
  genSampleMechTriggDeclared,
  genSampleMechTriggInstalled,
} from '@src/.test/assets/genSampleMechTriggs';
import { getOneSystemdUserDir } from '@src/infra/systemd/getOneSystemdUserDir';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asMechUnitsOfTriggs } from './asMechUnitsOfTriggs';
import { asMechUnitTexts } from './asMechUnitTexts';
import { getAllMechUnitsInstalled } from './getAllMechUnitsInstalled';

const TREE = { tree: '/home/kai/git/surf', tree8: '1f0c9a2e' };
const TIDE = 'skill://repo=.this/role=any/skill=tide.log';
const WAX = 'skill://repo=.this/role=any/skill=wax.board';

const asCron = (input: { trigg8: string; skill: string }) =>
  genSampleMechTriggInstalled({
    of: genSampleMechTriggDeclared({
      kind: 'cron',
      trigg: 'cron://P1W',
      source: 'rhx get cron://P1W --output echo',
      skill: input.skill,
    }),
    trigg8: input.trigg8,
  });
const aSock = genSampleMechTriggInstalled({
  of: genSampleMechTriggDeclared({ filter: 'review' }),
});

describe('getAllMechUnitsInstalled', () => {
  const homeWas = process.env.HOME;
  afterEach(() => {
    process.env.HOME = homeWas;
  });

  given('[case1] units whose files have random names', () => {
    when('[t0] the names fall one way, and then the other', () => {
      then('they are read in one order, by what wakes each', () => {
        for (const ids of [
          { tide: '11111111', wax: 'eeeeeeee' },
          { tide: 'eeeeeeee', wax: '11111111' },
        ]) {
          process.env.HOME = genTempDir({ slug: 'units-order' });
          const dir = getOneSystemdUserDir();
          mkdirSync(dir, { recursive: true });
          const units = asMechUnitsOfTriggs({
            triggs: [
              aSock,
              asCron({ trigg8: ids.wax, skill: WAX }),
              asCron({ trigg8: ids.tide, skill: TIDE }),
            ],
          });
          for (const unit of units)
            for (const { name, text } of asMechUnitTexts({
              tree: TREE,
              unit,
              path: '/bin',
            }))
              writeFileSync(join(dir, name), text);
          expect(
            getAllMechUnitsInstalled(TREE).flatMap(({ triggs }) => [
              triggs[0]?.skill,
            ]),
          ).toEqual([TIDE, WAX, aSock.skill]);
        }
      });
    });
  });
});
