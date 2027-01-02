import { type IsoTimeStamp, subDuration } from 'iso-time';
import { z } from 'zod';

import {
  daoMechNoticesTold,
  type MechNoticeTold,
} from '@src/access/daos/daoMechNoticesTold';
import type {
  MechNoticeFound,
  MechNoticeMoment,
} from '@src/domain.objects/mech/MechNoticeFact';
import { genMechOverheadMeter } from '@src/domain.operations/mech/invocation/genMechOverheadMeter';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

import { writeFileSync } from 'node:fs';
import { asMechNoticesText } from './asMechNoticesText';
import { genMechNoticeLook, type MechNoticeLook } from './genMechNoticeLook';
import { getAllMechNotices } from './getAllMechNotices';
import { getAllMechNoticesUntold } from './getAllMechNoticesUntold';
import { MECH_NOTICE_KINDS } from './MECH_NOTICE_KINDS';
import { setMechUpkeepOfStop } from './setMechUpkeepOfStop';

/** how long what a clone was told is kept after its last stop. an idle clone past that is told once more */
const TOLD_KEPT = 'P7D';

const schemaOfPayload = z.object({
  session_id: z.string().min(1).nullish().catch(null),
  stop_hook_active: z.boolean().catch(false),
});

/**
 * .what = look for each notice that this clone is to be told now, and leave the words of it for the dispatcher
 * .why = the dispatcher alone knows what else this event says, and whether it could print ours. so the words are left
 *   in files, and so is what to do once they were printed: no notice goes, and none counts as told, before then (F233)
 *
 * .note = `<into>brain` and `<into>person` are the words, each only where there are any. at a boot all are the brain's
 * .note = `<into>after` has a line each, by tabs: `rm <whose> <path>`, for a note that goes once its words were
 *   printed, and `mv <whose> <draft> <place>`, for what this turn was told. there `whole` is where all was printed,
 *   and `brain` where the brain's part alone was
 * .note = whatever fails in here is told to the person, and fails no event (`[i020]`)
 */
export const execMechNotices = async (
  input: {
    trigg: 'hook://brain.onBoot' | 'hook://brain.onStop';
    clone: string | null;

    /** the event's own json, as claude gave it */
    payload: string;

    /** the words' path, less its last word */
    into: string;
  },
  context: Pick<
    MechNoticeLook,
    'cli' | 'places' | 'path' | 'platform' | 'manifest'
  > & { getNow: () => IsoTimeStamp },
): Promise<void> => {
  const { trigg, clone, into } = input;
  const { getNow, ...at } = context;
  const getOverhead = genMechOverheadMeter();
  const payload = schemaOfPayload.safeParse(
    asJsonParsedOrNull({ content: input.payload }),
  );
  const moment: MechNoticeMoment =
    trigg === 'hook://brain.onBoot'
      ? 'boot'
      : payload.data?.stop_hook_active
        ? 'turn-later'
        : 'turn-first';
  const whose = clone ?? payload.data?.session_id ?? null;
  const put = (name: 'brain' | 'person' | 'after', text: string): void => {
    if (text !== '') writeFileSync(`${into}${name}`, text, { mode: 0o600 });
  };
  try {
    const found = await getAllMechNotices(
      await genMechNoticeLook({ now: getNow(), moment, clone }, at),
    );
    const { untold, lines } = getOneTurnAccount(
      { found, moment, whose },
      { runtime: at.places.runtime },
    );
    const asOfPart = (part: 'brain' | 'person'): string =>
      asMechNoticesText(
        {
          facts: untold.filter((fact) => asPartOf({ fact, moment }) === part),
        },
        { kinds: MECH_NOTICE_KINDS },
      );
    put('brain', asOfPart('brain'));
    put('person', asOfPart('person'));

    // one that a peer told already has no words, and goes with whatever else does
    const covered = found.filter(({ stand }) => stand === 'covered');
    const notes = [...untold, ...covered].flatMap((fact) =>
      fact.files.flatMap((path) => [['rm', asPartOf({ fact, moment }), path]]),
    );
    put(
      'after',
      [...notes, ...lines].flatMap((line) => [`${line.join('\t')}\n`]).join(''),
    );
  } catch (error) {
    put(moment === 'boot' ? 'brain' : 'person', asFailedText({ error }));
  }

  // a clone that boots takes away what was told to those that stop no more
  const { runtime } = at.places;
  if (moment === 'boot' && runtime !== null)
    getDoneOrRefused(() =>
      daoMechNoticesTold.del.allBefore({
        runtime,
        before: subDuration(getNow(), TOLD_KEPT),
      }),
    );
  await setMechUpkeepOfStop(
    { task: 'notices', overhead: getOverhead(), now: getNow() },
    at,
  );
};

/** at a boot no one is at the terminal yet, as often as not, and claude shows a brain what a boot prints */
const asPartOf = (input: {
  fact: MechNoticeFound;
  moment: MechNoticeMoment;
}): 'brain' | 'person' => (input.moment === 'boot' ? 'brain' : input.fact.to);

/**
 * .what = what is told now; and the drafts of what this turn was told, each as an `mv` for once it was printed
 *
 * .note = where no draft can be written, a later stop tells only what goes as it is told: any other would be told at
 *   each stop, and the turn would never end
 */
const getOneTurnAccount = (
  input: {
    found: MechNoticeFound[];
    moment: MechNoticeMoment;
    whose: string | null;
  },
  context: { runtime: string | null },
): { untold: MechNoticeFound[]; lines: string[][] } => {
  const { found, moment, whose } = input;
  const { runtime } = context;
  const kinds = MECH_NOTICE_KINDS;
  const ref = runtime === null || whose === null ? null : { runtime, whose };
  const before = ref && getDoneOrRefused(() => daoMechNoticesTold.get.one(ref));
  const account = getAllMechNoticesUntold(
    { found, moment, told: before },
    { kinds },
  );
  const { told } = account;
  const lines =
    ref && told
      ? getDoneOrRefused(() =>
          (['whole', 'brain'] as const).flatMap((of) => {
            const { draft, place } = daoMechNoticesTold.set.draft({
              ...ref,
              of,
              told: asToldOnce(told[of]),
            });
            return [['mv', of, draft, place]];
          }),
        )
      : null;
  if (lines) return { untold: account.untold, lines };
  if (moment !== 'turn-later') return { untold: account.untold, lines: [] };
  const blind = getAllMechNoticesUntold(
    { found, moment, told: null },
    { kinds },
  );
  return { untold: blind.untold, lines: [] };
};

/** two facts about the same are one line */
const asToldOnce = (told: MechNoticeTold[]): MechNoticeTold[] =>
  told.filter(
    (one, index) =>
      told.findIndex(
        ({ kind, about }) => kind === one.kind && about === one.about,
      ) === index,
  );

/** null where the box refuses it, by whichever errno */
const getDoneOrRefused = <T>(work: () => T): T | null => {
  try {
    return work();
  } catch (error) {
    if (asErrnoCode({ error }) === null) throw error;
    return null;
  }
};

const asFailedText = (input: { error: unknown }): string =>
  [
    '💥 MalfunctionError: no one could look for what the roles mech has to tell',
    `   ├─ reason = ${String(input.error).split('\n')[0]}`,
    '   └─ every budget and quarantine binds as before. it is a defect of rhachet, so tell whoever keeps it',
    '',
  ].join('\n');
