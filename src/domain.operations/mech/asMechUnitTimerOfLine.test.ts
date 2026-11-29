import { then } from 'test-fns';

import type { MechUnitLine } from './asMechUnitLinesOfFiles';
import { asMechUnitTimerOfLine } from './asMechUnitTimerOfLine';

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

const TEST_CASES: Array<{
  description: string;
  given: Partial<MechUnitLine>;
  expect: string;
}> = [
  {
    description: 'a named timer wins',
    given: { timer: 'custom.timer' },
    expect: 'custom.timer',
  },
  {
    description: 'no timer yields the timer of the service base name',
    given: { unit: 'nightly.service', timer: null },
    expect: 'nightly.timer',
  },
  {
    description: 'a unit with no .service suffix gains .timer',
    given: { unit: 'nightly', timer: null },
    expect: 'nightly.timer',
  },
  {
    description: 'only the last .service is cut',
    given: { unit: 'a.service.b.service', timer: null },
    expect: 'a.service.b.timer',
  },
  {
    description: 'a daemon with no timer reaches its base name timer',
    given: { kind: 'daemon', unit: 'loop.service', timer: null },
    expect: 'loop.timer',
  },
  {
    description: 'an empty timer name is kept, as it is no null',
    given: { timer: '' },
    expect: '',
  },
];

describe('asMechUnitTimerOfLine', () => {
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        asMechUnitTimerOfLine({ line: genUnitLine(thisCase.given) }),
      ).toEqual(thisCase.expect);
    }),
  );
});
