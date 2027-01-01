import { asSystemdTargetsOfUnitText } from './asSystemdTargetsOfUnitText';

const TEST_CASES = [
  {
    description: 'one target',
    text: '[Install]\nWantedBy=default.target\n',
    expect: ['default.target'],
  },
  {
    description: 'targets on one line, and on more than one',
    text: '[Install]\nWantedBy=a.target  b.target\nWantedBy=c.target\n',
    expect: ['a.target', 'b.target', 'c.target'],
  },
  {
    description: 'a unit with none has none',
    text: '[Service]\nExecStart=/bin/true\n',
    expect: [],
  },
  {
    description: 'a word of a line past its start is no target',
    text: '[Service]\nExecStart=/bin/echo WantedBy=x.target\n',
    expect: [],
  },
];

describe('asSystemdTargetsOfUnitText', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asSystemdTargetsOfUnitText({ text: thisCase.text })).toEqual(
        thisCase.expect,
      );
    }),
  );
});
