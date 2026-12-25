import { getOneCloneTraceSinkToLog } from '@src/domain.operations/clone/getOneCloneTraceSinkToLog';

import type { CliOutputMode } from './asCliOutputMode';

/**
 * .what = where a say's boot-cache wait lines go, per output mode
 * .why = under `--output json` stderr is a machine channel, so the wait lines go to the
 *   durable trace log; a tree run shows them on stderr. the cli edge owns that choice,
 *   so the dispatch pipe stays ignorant of output modes
 *
 * .note = the trace sink writes a line as given, so each wait line ends its own line
 */
export const asCloneSayWaitLineSink = (input: {
  repoPath: string;
  mode: CliOutputMode;
}): ((line: string) => void) =>
  input.mode === 'json'
    ? (line) =>
        getOneCloneTraceSinkToLog({ repoPath: input.repoPath })(`${line}\n`)
    : (line) => console.error(line);
