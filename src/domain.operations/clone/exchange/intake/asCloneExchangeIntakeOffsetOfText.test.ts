import { given, then, when } from 'test-fns';

import { asCloneExchangeIntakeOffsetOfText } from './asCloneExchangeIntakeOffsetOfText';

const CASES = [
  { text: '184220\n', expected: { byte: 184220, isSkip: false } },
  { text: '184220 skip\n', expected: { byte: 184220, isSkip: true } },
  { text: '0', expected: { byte: 0, isSkip: false } },
  { text: '', expected: { byte: 0, isSkip: false } },
  { text: 'garbage', expected: { byte: 0, isSkip: false } },
  { text: '12 skipx', expected: { byte: 0, isSkip: false } },
];

describe('asCloneExchangeIntakeOffsetOfText', () => {
  given('offset file texts', () => {
    CASES.forEach((each) =>
      when(`the text is ${JSON.stringify(each.text)}`, () => {
        then(`it reads ${JSON.stringify(each.expected)}`, () => {
          expect(
            asCloneExchangeIntakeOffsetOfText({ text: each.text }),
          ).toEqual(each.expected);
        });
      }),
    );
  });
});
