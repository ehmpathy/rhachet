import type { IsoTimeStamp } from 'iso-time';

import { genMechOverheadMeter } from '@src/domain.operations/mech/invocation/genMechOverheadMeter';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { asStopWordsJoined } from './asStopWordsJoined';
import type { MechNoticeLook } from './genMechNoticeLook';
import { setMechUpkeepOfStop } from './setMechUpkeepOfStop';

/**
 * .what = join all that was said at one stop, each part from a file of the dispatcher's own, and tell it as one json
 * .why = bash can't read a json, and a stop that has one beside any other word needs both in it (F239)
 *
 * .note = what it cost is put on record once the words are out, so no one waits on that
 */
export const execMechWords = async (
  input: {
    refused: string | null;
    crashed: string | null;
    jsons: string[];
    person: string | null;
  },
  context: Pick<MechNoticeLook, 'places'> & {
    tell: (said: string) => void;
    getNow: () => IsoTimeStamp;
  },
): Promise<void> => {
  const getOverhead = genMechOverheadMeter();
  context.tell(
    asStopWordsJoined({
      refused: asWords(input.refused),
      crashed: asWords(input.crashed),
      jsons: input.jsons.flatMap((path) => [asWords(path)]),
      person: asWords(input.person),
    }),
  );
  await setMechUpkeepOfStop(
    { task: 'words', overhead: getOverhead(), now: context.getNow() },
    context,
  );
};

const asWords = (path: string | null): string =>
  path === null ? '' : (getFileContentOrNull({ path }) ?? '');
