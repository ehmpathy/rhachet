import { asTsvLine } from './asTsvLine';

const CASES: { description: string; fields: string[]; line: string }[] = [
  { description: 'plain words', fields: ['a', 'b c'], line: 'a\tb c' },
  { description: 'an empty field', fields: ['a', '', 'b'], line: 'a\t\tb' },
  { description: 'a tab', fields: ['a\tb'], line: 'a\\tb' },
  { description: 'a line break', fields: ['a\r\nb'], line: 'a\\r\\nb' },
  {
    description: 'the letters of an escape, which stay apart from one',
    fields: ['a\\tb'],
    line: 'a\\\\tb',
  },
];

describe('asTsvLine', () => {
  CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asTsvLine(thisCase)).toEqual(thisCase.line);
    }),
  );
});
