import { toMilliseconds } from 'iso-time';
import { z } from 'zod';

import { MechKeeperBox } from '@src/domain.objects/mech/MechKeeperBox';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';
import { schemaOfIsoTimeStamp } from '@src/infra/time/schemaOfIsoTimeStamp';
import { asFieldsOfTsvLine } from '@src/infra/tsv/asFieldsOfTsvLine';
import { asTsvLine } from '@src/infra/tsv/asTsvLine';

import { asMechKeeperBoxPath } from './asMechKeeperBoxPath';

const FORM = '1';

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
      box.cpuBefore === null ? '-' : String(toMilliseconds(box.cpuBefore)),
    ],
  });
};

const asMechKeeperBoxOfLine = (input: {
  line: string;
  skill: string;
}): MechKeeperBox | null => {
  const fields = asFieldsOfTsvLine({ line: input.line });
  const read = schemaOfFields.safeParse(fields.slice(0, FIELDS));
  if (!read.success) return null;

  // an older rhachet wrote none, so a line without it is as whole
  const cpu = schemaOfCount.safeParse(fields[FIELDS]);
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
    cpuBefore: cpu.success ? { milliseconds: cpu.data } : null,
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

/** how many of them each line has; what is after them came later, and may be absent */
const FIELDS = 13;
