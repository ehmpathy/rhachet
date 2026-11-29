import { asMechQuarantinePaths } from './asMechQuarantinePaths';

describe('asMechQuarantinePaths', () => {
  test('lays out the marker, stub, strikes and baseline of one key', () => {
    expect(
      asMechQuarantinePaths({
        quarantineDir: '/q',
        key: 'ehmpathy.mechanic.x',
      }),
    ).toEqual({
      toolsDir: '/q/tools',
      strikesDir: '/q/strikes',
      pollDir: '/q/poll',
      markerPath: '/q/tools/ehmpathy.mechanic.x.json',
      stubPath: '/q/tools/ehmpathy.mechanic.x.released',
      strikesPath: '/q/strikes/ehmpathy.mechanic.x.tsv',
      baselinePath: '/q/poll/ehmpathy.mechanic.x',
    });
  });
});
