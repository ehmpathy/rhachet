import { given, then } from 'test-fns';

import { asMechUnitLineOfName } from './asMechUnitLineOfName';
import type { MechUnitLine } from './asMechUnitLinesOfFiles';

const genUnitLine = (patch: Partial<MechUnitLine>): MechUnitLine => ({
  key: 'ehmpathy.mechanic.nightly',
  author: 'repo=ehmpathy/role=mechanic',
  command: 'bash nightly.sh',
  lineName: 'nightly',
  safety: false,
  cpu: null,
  wall: null,
  breach: null,
  kind: 'cron',
  unit: 'nightly.service',
  timer: null,
  cpuPerMinute: null,
  ...patch,
});

const LINE_NIGHTLY = genUnitLine({});
const LINE_LOOP = genUnitLine({
  key: 'ehmpathy.mechanic.loop',
  lineName: 'loop',
  kind: 'daemon',
  unit: 'loop.service',
  timer: 'tick.timer',
});

describe('asMechUnitLineOfName', () => {
  given('[case1] two unit lines', () => {
    const lines = [LINE_NIGHTLY, LINE_LOOP];
    const TEST_CASES: Array<{
      description: string;
      unit: string;
      expect: MechUnitLine | null;
    }> = [
      {
        description: 'a service name finds its line',
        unit: 'loop.service',
        expect: LINE_LOOP,
      },
      {
        description: 'a timer of the base name finds its line',
        unit: 'nightly.timer',
        expect: LINE_NIGHTLY,
      },
      {
        description: 'a named timer finds its line',
        unit: 'tick.timer',
        expect: LINE_LOOP,
      },
      {
        description:
          'the base name timer of a line with a named timer is no match',
        unit: 'loop.timer',
        expect: null,
      },
      {
        description: 'an unpriced unit is null',
        unit: 'other.service',
        expect: null,
      },
      {
        description: 'an empty name is null',
        unit: '',
        expect: null,
      },
    ];

    TEST_CASES.forEach((thisCase) =>
      then(thisCase.description, () => {
        expect(asMechUnitLineOfName({ lines, unit: thisCase.unit })).toEqual(
          thisCase.expect,
        );
      }),
    );
  });

  given('[case2] no lines', () => {
    then('any name is null', () => {
      expect(
        asMechUnitLineOfName({ lines: [], unit: 'nightly.service' }),
      ).toBeNull();
    });
  });

  given('[case3] two lines that share a unit name', () => {
    then('the first line wins', () => {
      const first = genUnitLine({ lineName: 'first' });
      const second = genUnitLine({ lineName: 'second' });
      expect(
        asMechUnitLineOfName({
          lines: [first, second],
          unit: 'nightly.service',
        }),
      ).toBe(first);
    });
  });
});
