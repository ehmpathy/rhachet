import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import { asMechKeeperReadout } from '@src/domain.operations/mech/keepers/asMechKeeperReadout';
import { genContextMechKeeper } from '@src/domain.operations/mech/keepers/genContextMechKeeper';
import { getAllMechKeepers } from '@src/domain.operations/mech/keepers/getAllMechKeepers';
import { getAllMechKeepersOfRoles } from '@src/domain.operations/mech/report/getAllMechKeepersOfRoles';

import { asMechNoticeWhoseOfSkill } from './asMechNoticeWhoseOfSkill';
import type { MechNoticeLook } from './genMechNoticeLook';
import { getAllMechBoxesUpOfGone } from './getAllMechBoxesUpOfGone';

/**
 * .what = each keeper that has a process up now, with its reason and what it uses; and each box that is up with no
 *   keeper here any more, with what ends it
 * .why = what outlives its invocation is seen by no one who called it, so the person here is told that it is up
 *
 * .note = for the person: a keeper within its box is as it was meant to be, and gives a clone naught to mend
 * .note = while git is midway, a role may be back a commit later, so no box is told as one whose keeper is gone
 */
export const getAllMechNoticesOfKeepers = (
  look: Pick<MechNoticeLook, 'mechs' | 'places' | 'now'> & {
    view: Pick<MechNoticeLook['view'], 'git'>;
  },
): MechNoticeFact[] => {
  const { runtime, tree } = look.places;
  const context =
    runtime === null ? null : genContextMechKeeper({ gitroot: tree.tree });
  if (!context) return [];
  const keepers = getAllMechKeepersOfRoles(look.mechs);
  const ofRoles = getAllMechKeepers(
    { keepers, now: look.now },
    context,
  ).flatMap((seen): MechNoticeFact[] =>
    seen.box.kind === 'up'
      ? [
          {
            about: seen.skill,
            lastAsk: null,
            to: 'person',
            stand: 'tell',
            files: [],
            whose: asMechNoticeWhoseOfSkill({
              skill: seen.skill,
              ifNone: 'everyone',
            }),
            said: {
              kind: 'node',
              node: asMechKeeperReadout({ seen, now: look.now }),
            },
          },
        ]
      : [],
  );
  return look.view.git
    ? ofRoles
    : [...ofRoles, ...getAllOfGone({ keepers }, context)];
};

/** each box that is up here with no keeper in any role, as one notice */
const getAllOfGone = (
  ...ask: Parameters<typeof getAllMechBoxesUpOfGone>
): MechNoticeFact[] =>
  getAllMechBoxesUpOfGone(...ask).flatMap(
    ({ slice, about }): MechNoticeFact[] => [
      {
        about: slice,
        lastAsk: null,
        to: 'person',
        stand: 'tell',
        files: [],
        whose: { kind: 'everyone' },
        said: {
          kind: 'node',
          node: {
            text: `${about} · no role here has that keeper any more`,
            below: [`box = ${slice} · up`, 'solve = rhx init, which ends it'],
          },
        },
      },
    ],
  );
