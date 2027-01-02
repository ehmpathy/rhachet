import { asTreeNodeLines } from './asTreeNodeLines';

describe('asTreeNodeLines', () => {
  it('draws each branch, and those below it', () => {
    expect(
      asTreeNodeLines({
        nodes: [
          'board = longboard',
          {
            text: 'spots',
            below: ['trestles', { text: 'reef', below: ['a'] }],
          },
          { text: 'fix: wax it', below: ['rhx wax'] },
        ],
        indent: '   ',
      }),
    ).toEqual([
      '   ├─ board = longboard',
      '   ├─ spots',
      '   │  ├─ trestles',
      '   │  └─ reef',
      '   │     └─ a',
      '   └─ fix: wax it',
      '      └─ rhx wax',
    ]);
  });
  it('frames a quote, as it is, below whatever it is of', () => {
    expect(
      asTreeNodeLines({
        nodes: [{ text: 'it said', below: [{ quote: ['one', '', '  two'] }] }],
        indent: '',
      }),
    ).toEqual([
      '└─ it said',
      '   ├─',
      '   │',
      '   │  one',
      '   │',
      '   │    two',
      '   │',
      '   └─',
    ]);
  });
  it('draws naught of naught', () => {
    expect(asTreeNodeLines({ nodes: [], indent: '' })).toEqual([]);
  });
});
