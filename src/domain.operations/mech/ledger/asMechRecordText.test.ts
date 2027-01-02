import { asMechRecordText } from './asMechRecordText';
import { asMechRecordTextWeight } from './asMechRecordTextWeight';
import { asMechRecordTree } from './asMechRecordTree';

const TEST_CASES = [
  {
    description: 'one that just fits is as it was',
    given: { text: 'x'.repeat(128) },
    expect: { text: 'x'.repeat(128) },
  },
  {
    description: 'one letter too many: it is cut, and its `…` is weighed too',
    given: { text: 'x'.repeat(129) },
    expect: { text: `${'x'.repeat(125)}…` },
  },
  {
    description: 'a letter of four bytes is never cut in two',
    given: { text: '🌊'.repeat(33) },
    expect: { text: `${'🌊'.repeat(31)}…` },
  },
  {
    description: 'a quote weighs two, since json escapes it',
    given: { text: '"'.repeat(65) },
    expect: { text: `${'"'.repeat(62)}…` },
  },
];

describe('asMechRecordText', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      const text = asMechRecordText({ ...thisCase.given, of: 'trigg' });
      expect(text).toEqual(thisCase.expect.text);
      expect(asMechRecordTextWeight({ text })).toBeLessThanOrEqual(128);
    });
});

describe('asMechRecordTree', () => {
  test('a path that fits is told whole, and a longer one by its eight letters', () => {
    const fits = `/${'a'.repeat(383)}`;
    expect(asMechRecordTree({ tree: fits, tree8: '1a2b3c4d' })).toEqual(fits);
    expect(asMechRecordTree({ tree: `${fits}a`, tree8: '1a2b3c4d' })).toEqual(
      '1a2b3c4d',
    );
  });
});
