import {
  MECH_NOTICE_KIND_NAMES,
  type MechNoticeFact,
  type MechNoticeFound,
  type MechNoticeKind,
} from '@src/domain.objects/mech/MechNoticeFact';
import { getAllMechCarriersOfRole } from '@src/domain.operations/mech/triggs/getAllMechCarriersOfRole';

import type { MechNoticeLook } from './genMechNoticeLook';
import { MECH_NOTICE_KINDS } from './MECH_NOTICE_KINDS';

/**
 * .what = each fact here that this clone is one to be told of, whether or not it was told already
 * .why = who is told is one rule for every kind, so no reader has to keep it
 *
 * .note = a kind whose reader fails tells that in its place, to the person, and every other kind is told as ever:
 *   a defect of ours is never silent, and never hides a peer
 */
export const getAllMechNotices = async (
  look: MechNoticeLook,
): Promise<MechNoticeFound[]> => {
  const found = await Promise.all(
    MECH_NOTICE_KIND_NAMES.flatMap((kind) => [getAllOfKind({ kind }, look)]),
  );
  return found.flat().filter((fact) => isForClone({ fact }, look));
};

const getAllOfKind = async (
  input: { kind: MechNoticeKind },
  look: MechNoticeLook,
): Promise<MechNoticeFound[]> => {
  const { kind } = input;
  try {
    const facts = await MECH_NOTICE_KINDS[kind].read(look);
    return facts.flatMap((fact) => [{ ...fact, kind }]);
  } catch (error) {
    // an error of ours has its glyph and its class in its message, so the `Error: ` and the glyph ahead say no more
    const reason = `${String(error).split('\n')[0]}`.replace(
      /^Error: \S+ (?=\w+Error: )/,
      '',
    );
    return [
      {
        kind,
        about: 'its reader failed',
        lastAsk: null,
        whose: { kind: 'everyone' },
        to: 'person',
        stand: 'tell',
        files: [],
        said: {
          kind: 'text',
          text: [
            `💥 MalfunctionError: no one could look for notices of the kind ${kind}`,
            `   ├─ reason = ${reason}`,
            '   └─ every other kind was looked for. it is a defect of rhachet, so tell whoever keeps it',
          ].join('\n'),
        },
      },
    ];
  }
};

/** a clone that no one can say the roles of is told all: one word too many beats one that no one heard */
const isForClone = (
  input: { fact: MechNoticeFact },
  look: Pick<MechNoticeLook, 'clone' | 'roles' | 'view'>,
): boolean => {
  const { whose } = input.fact;
  if (whose.kind === 'everyone') return true;
  if (whose.kind === 'clone') return whose.clone === look.clone;
  const { roles } = look;
  if (roles === null) return true;
  const isMine = whose.roles.some(({ repo, role }) =>
    roles.some((one) => one.repo === repo && one.role === role),
  );
  if (isMine || whose.ifNone === 'no-one') return isMine;
  return whose.roles.every((role) => {
    const { tree, clones } = getAllMechCarriersOfRole({
      role,
      view: look.view,
    });
    return tree === 'not' && clones.length === 0;
  });
};
