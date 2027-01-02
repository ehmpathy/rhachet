import { asMechTreeLine } from '@src/domain.operations/mech/tree/asMechTreeLine';
import { asMechTreeOfUnitText } from '@src/domain.operations/mech/tree/asMechTreeOfUnitText';

import { asMechSliceText } from './asMechSliceText';

describe('asMechSliceText', () => {
  test('a box: its limits, with one task more than its key allows', () => {
    expect(
      asMechSliceText({
        tree: '/home/kai/surf',
        words: 'rhachet: the box of use.testdb',
        limits: {
          'iron.ram.size': 'MiB 256',
          'iron.cpu.rate': 'CORE 1.5',
          'proc.depth': 'TASK 64',
        },
      }).split('\n'),
    ).toEqual([
      '[Unit]',
      'Description=rhachet: the box of use.testdb',
      '',
      '[Slice]',
      'CPUWeight=100',
      'MemoryMax=268435456',
      'MemorySwapMax=0',
      'CPUQuota=150%',
      'TasksMax=65',
      '',
      '[X-Rhachet]',
      'Tree=/home/kai/surf',
      '',
    ]);
  });

  test('a sum with no limit has its weight alone, and its worktree still', () => {
    const text = asMechSliceText({ tree: '/t', words: 'a', limits: {} });
    expect(text).toContain('[Slice]\nCPUWeight=100\n\n[X-Rhachet]\nTree=/t\n');
  });

  test('words of a person never end a line, nor open a word of systemd’s', () => {
    const text = asMechSliceText({
      tree: '/t',
      words: '100%\nMemoryMax=1\\',
      limits: {},
    });
    expect(text).toContain('Description=100%% MemoryMax=1/\n');
  });

  test('a rate too small for two decimals is the least there is', () => {
    const text = asMechSliceText({
      tree: '/t',
      words: 'a',
      limits: { 'iron.cpu.rate': 'CORE 0.00001' },
    });
    expect(text).toContain('CPUQuota=0.01%\n');
  });
});

describe('asMechTreeLine', () => {
  for (const tree of [
    '/home/kai/surf',
    '/a b/100%',
    '/%41',
    '/tail\\',
    '/two\nlines',
    '/été 🐢',
  ])
    test(`${JSON.stringify(tree)}, there and back`, () => {
      const line = asMechTreeLine({ tree });
      expect(line).not.toMatch(/[\n\\]/);
      expect(
        asMechTreeOfUnitText({ text: `[Slice]\n[X-Rhachet]\n${line}\n` }),
      ).toEqual(tree);
    });

  test('a text that names none, or one that can’t be read', () => {
    for (const text of [
      '',
      '[Slice]\nTree=/t\n',
      '[X-Rhachet]\nTree=\n',
      '[X-Rhachet]\nTree=/100%\n',
    ])
      expect(asMechTreeOfUnitText({ text })).toEqual(null);
  });
});
