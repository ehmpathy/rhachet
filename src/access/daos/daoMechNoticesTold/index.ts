import { type IsoTimeStamp, toMillisecondsSinceEpoch } from 'iso-time';

import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';
import { asFieldsOfTsvLine } from '@src/infra/tsv/asFieldsOfTsvLine';
import { asTsvLine } from '@src/infra/tsv/asTsvLine';

import { statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = one fact that a clone's turn was told
 */
export interface MechNoticeTold {
  kind: string;
  about: string;

  /** the word of whoever had asked about it by then; null where no one had */
  lastAsk: string | null;

  /** `again`: a second word came in this turn, and was told of. a third is not, or a stop could loop (F268) */
  asks: 'one' | 'again';
}

/**
 * .what = whose turn: a clone's serial, or the session's exid where its brain was started with none
 */
export interface MechNoticesToldRef {
  /** the worktree's runtime dir */
  runtime: string;
  whose: string;
}

/**
 * .what = what each clone's turn was told, one file per clone
 * .why = a stop tells only what is new since the last one of its turn, so what was told has to outlive that stop
 *   (F255)
 *
 * .note = one writer per file, that clone's own dispatcher, so there is no lock
 * .note = a draft is written beside its place, and lands once its words were printed. so a stop that died in
 *   between tells them twice, never not at all (F233)
 */
export const daoMechNoticesTold = {
  get: {
    /** null where there is no such file, or it can't be read: then no one knows what was told */
    one: (input: MechNoticesToldRef): MechNoticeTold[] | null => {
      const text = getFileContentOrNull({ path: asToldPath(input) });
      if (text === null) return null;
      return text
        .split('\n')
        .slice(0, -1)
        .flatMap((line) => {
          const [kind, about, lastAsk, again] = asFieldsOfTsvLine({ line });
          if (!kind || about === undefined) return [];
          return [
            {
              kind,
              about,
              lastAsk: lastAsk ? lastAsk : null,
              asks: again === 'again' ? ('again' as const) : ('one' as const),
            },
          ];
        });
    },
  },
  set: {
    /** `of` tells two drafts of one stop apart: which of them lands depends on what could be printed */
    draft: (
      input: MechNoticesToldRef & {
        of: string;
        told: MechNoticeTold[];
      },
    ): { draft: string; place: string } => {
      const place = asToldPath(input);
      const draft = join(
        asToldDir(input),
        `.${asSegment(input)}.${input.of}.draft`,
      );
      const lines = input.told.flatMap(({ kind, about, lastAsk, asks }) => [
        `${asTsvLine({ fields: [kind, about, lastAsk ?? '', asks === 'again' ? 'again' : ''] })}\n`,
      ]);
      setFileAtomic({ path: draft, content: lines.join('') }, { mode: 0o600 });
      return { draft, place };
    },
  },
  del: {
    /**
     * .what = each file here that no stop has written since then, a draft's too
     * .why = a clone that is gone takes its own away no more. one that is only idle is told once more, and no worse
     */
    allBefore: (input: {
      runtime: string;
      before: IsoTimeStamp;
    }): { gone: string[] } => {
      const dir = asToldDir(input);
      const beforeMs = toMillisecondsSinceEpoch(input.before);
      const gone = getAllDirEntriesOrNone({ dir }).filter((name) => {
        const found = statSync(join(dir, name), { throwIfNoEntry: false });
        return found !== undefined && found.mtimeMs < beforeMs;
      });
      for (const name of gone) delFileSync({ path: join(dir, name) });
      return { gone };
    },
  },
};

const asToldDir = (input: Pick<MechNoticesToldRef, 'runtime'>): string =>
  join(input.runtime, 'told');
const asSegment = (input: MechNoticesToldRef): string =>
  asPathSegmentOfUri({ uri: input.whose });
const asToldPath = (input: MechNoticesToldRef): string =>
  join(asToldDir(input), asSegment(input));
