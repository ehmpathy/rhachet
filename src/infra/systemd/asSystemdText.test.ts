import { asSystemdText } from './asSystemdText';

const TEST_CASES = [
  {
    description: 'a plain path stays as it is',
    text: '/bin/true',
    expect: '/bin/true',
  },
  { description: 'a percent is doubled', text: '100%', expect: '100%%' },
  { description: 'each percent is doubled', text: '%h/%n', expect: '%%h/%%n' },
  { description: 'none is none', text: '', expect: '' },
];

describe('asSystemdText', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asSystemdText({ text: thisCase.text })).toEqual(thisCase.expect);
    }),
  );
});
