import { UnexpectedCodePathError } from 'helpful-errors';
import { z } from 'zod';

import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';
import { MechKeeperBox } from '@src/domain.objects/mech/MechKeeperBox';
import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';
import { schemaOfIsoTimeStamp } from '@src/infra/time/schemaOfIsoTimeStamp';
import { asFieldsOfTsvLine } from '@src/infra/tsv/asFieldsOfTsvLine';
import { asTsvLine } from '@src/infra/tsv/asTsvLine';

import { join } from 'node:path';

const FORM = '1';
const ADDRESS = /^skill:\/\/repo=([^/]+)\/role=([^/]+)\/skill=([^/]+)$/;

/**
 * .what = the one line there is of each keeper's box, in its worktree's cache
 * .why = the gate reads it too, before each start, in rust. so it is one line of tabs, it has a version, and
 *   it only ever gains a field at its end
 *
 * .note = it takes no lock: whoever changes one has that box's
 * .note = a line that can't be read is none: the box is then judged as one that no one knows of
 */
export const daoMechKeeperBox = {
  get: (input: { tree: string; skill: string }): MechKeeperBox | null => {
    const text = getFileContentOrNull({ path: asMechKeeperBoxPath(input) });
    return text === null
      ? null
      : asMechKeeperBoxOfLine({ line: text.split('\n')[0] ?? '', ...input });
  },
  set: (input: { tree: string; box: MechKeeperBox }): void => {
    const { tree, box } = input;
    setFileAtomic(
      {
        path: asMechKeeperBoxPath({ tree, skill: box.skill }),
        content: `${asLineOfMechKeeperBox({ box })}\n`,
      },
      { mode: 0o600 },
    );
  },
  del: (input: { tree: string; skill: string }): void =>
    delFileSync({ path: asMechKeeperBoxPath(input) }),
};

/**
 * .what = where the line of one keeper's box is
 */
export const asMechKeeperBoxPath = (input: {
  tree: string;
  skill: string;
}): string => {
  const [, repo, role, skill] = ADDRESS.exec(input.skill) ?? [];
  if (!repo || !role || !skill)
    throw new UnexpectedCodePathError('a box is of a skill by its address', {
      skill: input.skill,
    });
  return join(
    input.tree,
    MECH_CACHE_DIR,
    'boxes',
    asPathSegmentOfUri({ uri: `${repo}.${role}.${skill}` }),
  );
};

const asLineOfMechKeeperBox = (input: { box: MechKeeperBox }): string => {
  const { box } = input;
  return asTsvLine({
    fields: [
      FORM,
      box.boot,
      String(box.node),
      box.since,
      box.trigg,
      box.clone ?? '-',
      box.readAt,
      String(box.killed),
      box.breachAt ?? '-',
      String(box.met.own),
      String(box.met.role),
      String(box.met.repo),
      String(box.met.below),
    ],
  });
};

const asMechKeeperBoxOfLine = (input: {
  line: string;
  skill: string;
}): MechKeeperBox | null => {
  const read = schemaOfFields.safeParse(
    asFieldsOfTsvLine({ line: input.line }).slice(0, FIELDS),
  );
  if (!read.success) return null;
  const [, boot, node, since, trigg, clone, readAt, killed, breachAt, ...met] =
    read.data;
  const [own, role, repo, below] = met;
  return new MechKeeperBox({
    skill: input.skill,
    boot,
    node,
    since,
    trigg,
    clone,
    readAt,
    killed,
    breachAt,
    met: { own, role, repo, below },
  });
};

const schemaOfCount = z.string().regex(/^\d+$/).transform(Number);
const schemaOfFields = z.tuple([
  z.literal(FORM),
  z.string().min(1),
  schemaOfCount,
  schemaOfIsoTimeStamp,
  z.string().min(1),
  z.string().transform((text) => (text === '-' ? null : text)),
  schemaOfIsoTimeStamp,
  schemaOfCount,
  z.union([z.literal('-').transform(() => null), schemaOfIsoTimeStamp]),
  schemaOfCount,
  schemaOfCount,
  schemaOfCount,
  schemaOfCount,
]);

/** how many of them this version reads; a newer one may have more at its end */
const FIELDS = 13;
