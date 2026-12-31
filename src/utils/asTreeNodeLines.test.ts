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
  it('draws naught of naught', () => {
    expect(asTreeNodeLines({ nodes: [], indent: '' })).toEqual([]);
  });
});
