import { asTriggOfSource } from './asTriggOfSource';

describe('asTriggOfSource', () => {
  describe('a source of its kind', () => {
    for (const [kind, source, address, eventsMost] of [
      ['hook', 'hook://brain.onTool', 'hook://brain.onTool', null],
      ['cron', 'rhx get cron://PT1H --output echo', 'cron://PT1H', null],
      ['sock', 'rhx get sock://a.b --output echo', 'sock://a.b', 1],
      [
        'sock',
        'rhx get sock://a.b --output echo --limit 1000',
        'sock://a.b',
        1000,
      ],
      ['sock', 'rhx get sock://a.b --limit 2 --output echo', 'sock://a.b', 2],
    ] as const)
      test(source, () => {
        expect(asTriggOfSource({ kind, source })).toEqual({
          trigg: { kind, address },
          eventsMost,
          lack: null,
        });
      });
  });

  describe('no source of its kind', () => {
    for (const [kind, source, lack] of [
      ['hook', 'rhx get hook://brain.onTool', 'no trigg'],
      ['hook', 'cron://PT1H', 'no hook'],
      ['cron', 'cron://PT1H', 'no command that gets its events'],
      ['cron', 'rhx get cron://PT1H', 'lacks `--output echo`'],
      ['cron', 'rhx get cron://PT1H --output json', 'lacks `--output echo`'],
      ['cron', 'rhx get cron://PT60M --output echo', "'PT1H'"],
      ['cron', 'rhx get cron://PT1H --output echo --limit 2', 'always one'],
      ['cron', 'rhx get sock://a.b --output echo', 'no cron'],
      ['sock', 'rhx get sock://a.b --output echo --limit 0', "'0'"],
      ['sock', 'rhx get sock://a.b --output echo --limit x', "'x'"],
      ['sock', 'rhx get sock://a.b --output echo --limit', 'has no value'],
      ['sock', 'rhx get sock://a.b --output echo --output echo', 'twice'],
      ['sock', 'rhx get sock://a.b --output echo --batch 2', '`--batch`'],
      ['sock', 'rhx get sock://a.b --output echo | head', 'a pipe'],
      ['sock', 'gh api events', 'no command that gets its events'],
      ['sock', '', 'no command that gets its events'],
    ] as const)
      test(`${kind}: '${source}'`, () => {
        const read = asTriggOfSource({ kind, source });
        expect(read.trigg).toEqual(null);
        expect(read.lack).toContain(lack);
      });
  });
});
