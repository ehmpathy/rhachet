import { genTempDir, given, then, when } from 'test-fns';

import { getCloneTraceLogPath } from '@src/domain.operations/clone/getCloneTraceLogPath';

import { readFileSync } from 'node:fs';
import { asCloneSayWaitLineSink } from './asCloneSayWaitLineSink';

describe('asCloneSayWaitLineSink (integration)', () => {
  given('[case1] the tree output mode', () => {
    when('[t0] a wait line is sunk', () => {
      then('it lands on stderr, and no trace log is written', () => {
        const repoPath = genTempDir({ slug: 'wait-line-sink-tree' });
        const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
        asCloneSayWaitLineSink({ repoPath, mode: 'tree' })('ℹ a wait line');
        const calls = spy.mock.calls;
        spy.mockRestore();
        expect(calls).toEqual([['ℹ a wait line']]);
      });
    });
  });

  given('[case2] the json output mode', () => {
    when('[t0] a wait line is sunk', () => {
      then('it lands in the trace log, one line, never on stderr', () => {
        const repoPath = genTempDir({ slug: 'wait-line-sink-json' });
        const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
        asCloneSayWaitLineSink({ repoPath, mode: 'json' })('ℹ a wait line');
        const calls = spy.mock.calls;
        spy.mockRestore();
        expect(calls).toEqual([]);
        const logged = readFileSync(
          getCloneTraceLogPath({ repoPath, at: new Date() }),
          'utf8',
        );
        expect(logged).toEqual('ℹ a wait line\n');
      });
    });
  });
});
