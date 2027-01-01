import type { MechNotice } from '@src/domain.objects/mech/MechNotice';
import type {
  MechNoticeFact,
  MechNoticeWhose,
} from '@src/domain.objects/mech/MechNoticeFact';

import { asMechNoticeWhoseOfSkill } from './asMechNoticeWhoseOfSkill';
import type { MechNoticeLook } from './genMechNoticeLook';

type MechNoticeOfText = Exclude<MechNotice, { kind: 'struck' }>;

/**
 * .what = the notices of one kind that whoever saw the fact wrote down, each whole
 * .why = these leave no trace elsewhere: an invocation with no limits, a write that was lost, what a sum ended
 *
 * .note = `goes`: whether its file goes once it is told. else it stays till whoever wrote it finds it no longer so
 */
export const getAllMechNoticesOfNotes = (
  input: {
    kind: MechNoticeOfText['kind'];
    to: MechNoticeFact['to'];
    goes: 'once-told' | 'never';
  },
  look: Pick<MechNoticeLook, 'notes'>,
): MechNoticeFact[] =>
  look.notes.flatMap(({ path, notice }): MechNoticeFact[] => {
    if (notice.kind === 'struck' || notice.kind !== input.kind) return [];
    return [
      {
        about: notice.kind === 'init-failed' ? 'init' : notice.skill,
        lastAsk: null,
        to: input.to,
        stand: 'tell',
        whose: asWhose(notice),
        said: { kind: 'text', text: notice.text },
        files: input.goes === 'once-told' ? [path] : [],
      },
    ];
  });

const asWhose = (notice: MechNoticeOfText): MechNoticeWhose => {
  if (notice.kind === 'init-failed' || notice.kind === 'write-lost')
    return { kind: 'everyone' };
  if (notice.kind === 'invocation-unwatched')
    return notice.clone === null
      ? { kind: 'everyone' }
      : { kind: 'clone', clone: notice.clone };
  return asMechNoticeWhoseOfSkill({ skill: notice.skill, ifNone: 'no-one' });
};
