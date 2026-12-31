import { asFieldsOfTsvLine } from './asFieldsOfTsvLine';
import { asTsvLine } from './asTsvLine';

const CASES: { description: string; fields: string[] }[] = [
  { description: 'plain words', fields: ['a', 'b c'] },
  { description: 'an empty field', fields: ['a', '', 'b'] },
  { description: 'a tab', fields: ['a\tb'] },
  { description: 'a line break', fields: ['a\r\nb'] },
  { description: 'the letters of an escape', fields: ['a\\tb', '\\'] },
];

describe('asFieldsOfTsvLine', () => {
  for (const thisCase of CASES)
    test(`${thisCase.description}: there and back`, () => {
      const line = asTsvLine({ fields: thisCase.fields });
      expect(asFieldsOfTsvLine({ line })).toEqual(thisCase.fields);
    });
});
