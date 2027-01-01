import { given, then, when } from 'test-fns';

import {
  genSampleMechTriggDeclared,
  genSampleMechTriggInstalled,
} from '@src/.test/assets/genSampleMechTriggs';
import { asMechTreeOfUnitText } from '@src/domain.operations/mech/tree/asMechTreeOfUnitText';

import { asMechTriggsOfUnitText } from './asMechTriggsOfUnitText';
import { asMechUnitsOfTriggs } from './asMechUnitsOfTriggs';
import { asMechUnitTexts } from './asMechUnitTexts';

const TREE = { tree: '/home/kai/git/surf 100% "$up\\"', tree8: '1f0c9a2e' };

const review = genSampleMechTriggInstalled({
  of: genSampleMechTriggDeclared({ filter: 'review' }),
});
const ofForeman = genSampleMechTriggInstalled({
  of: genSampleMechTriggDeclared({
    role: { repo: 'surfschool', role: 'foreman' },
  }),
  trigg8: '90be17c4',
  carrier: 'clone',
});
const asCron = (trigg8: string) =>
  genSampleMechTriggInstalled({
    of: genSampleMechTriggDeclared({
      kind: 'cron',
      trigg: 'cron://PT5H',
      source: 'rhx get cron://PT5H --output echo',
    }),
    trigg8,
  });

describe('asMechUnitTexts', () => {
  given('[case1] two crons on one address, and two socks on one', () => {
    const triggs = [review, asCron('aaaaaaaa'), ofForeman, asCron('bbbbbbbb')];
    const units = asMechUnitsOfTriggs({ triggs });

    when('[t0] their units are asked for', () => {
      then('each cron has its own, and the socks share one', () => {
        expect(
          units.flatMap((unit) => [
            `${unit.kind} ${unit.triggs.flatMap((one) => [one.trigg8]).join(' ')}`,
          ]),
        ).toEqual(['sock 5c1f09aa 90be17c4', 'cron aaaaaaaa', 'cron bbbbbbbb']);
      });
    });

    when('[t1] they are written', () => {
      const files = units.flatMap((unit) =>
        asMechUnitTexts({ tree: TREE, unit, path: '/opt/my node/bin:/bin' }),
      );

      then('each file is as systemd reads it', () => {
        expect(
          files
            .slice(0, 4)
            .flatMap(({ name, text }) => [`# ${name}\n${text}`])
            .join('\n'),
        ).toMatchSnapshot();
      });

      then('what each is for is read back out of it, whole', () => {
        const wakers = files.filter(({ name }) => !name.endsWith('.service'));
        expect(
          wakers.flatMap(({ text }) => asMechTriggsOfUnitText({ text })),
        ).toEqual(units.flatMap((unit) => unit.triggs));
        for (const { text } of wakers)
          expect(asMechTreeOfUnitText({ text })).toEqual(TREE.tree);
      });
    });
  });

  given('[case2] a unit’s text that a hand has cut', () => {
    when('[t0] it is read', () => {
      then('a line that isn’t whole names none', () => {
        const head = '[X-Rhachet]\nTree=/a\nAddress=cron://PT1H\n';
        for (const text of [
          '',
          head,
          `${head}Trigg=aaaaaaaa\t.this/any\n`,
          `${head}Trigg=aaaaaaaa\t.this/any\tskill://x\t-\t11111111\tno-one\n`,
          '[X-Rhachet]\nTrigg=aaaaaaaa\t.this/any\tskill://x\t-\t11111111\ttree\n',
        ])
          expect(asMechTriggsOfUnitText({ text })).toEqual([]);
      });
    });
  });
});
