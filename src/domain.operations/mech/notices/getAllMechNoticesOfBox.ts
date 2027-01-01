import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import {
  getOneSystemdUserReach,
  type SystemdUserReach,
} from '@src/infra/systemd/getOneSystemdUserReach';
import { asCountText } from '@src/utils/asCountText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import type { MechNoticeLook } from './genMechNoticeLook';

/**
 * .what = that this box can't wake a cron or a sock, or can't once its person logs out; none where it can, or
 *   where no trigg here needs it
 * .why = a cron that never runs says naught by itself
 *
 * .note = for the person: a user manager and its linger are theirs to have, and no clone's
 * .note = a systemd that gave no answer in time is told as that, never as one that can't
 */
export const getAllMechNoticesOfBox = async (
  look: MechNoticeLook,
): Promise<MechNoticeFact[]> => {
  const { declared } = look.view;
  if (declared.length === 0 || look.platform !== 'linux') return [];
  const reach = await getOneSystemdUserReach({
    path: look.path,
    wait: MECH_BUILTIN_LIMITS.hooks.hookUnitWait,
  });
  if (reach.word === 'always') return [];
  const isSilent = reach.word === 'none' && reach.silentFor !== null;
  return [
    {
      about: isSilent ? 'silent' : reach.word,
      lastAsk: null,
      to: 'person',
      stand: 'tell',
      files: [],
      whose: {
        kind: 'roles',
        roles: declared.flatMap(({ role }) => [role]),
        ifNone: 'no-one',
      },
      said: {
        kind: 'node',
        node: asNode({
          reach,
          count: asCountText({ count: declared.length, of: 'trigg' }),
        }),
      },
    },
  ];
};

const asNode = (input: {
  reach: SystemdUserReach;
  count: string;
}): TreeNode => {
  const { reach, count } = input;
  if (reach.word !== 'none')
    return {
      text: `${count} here run till this person's last logout, and not past it`,
      below: ['solve = loginctl enable-linger'],
    };
  if (reach.silentFor !== null)
    return {
      text: `no one can tell if ${count} here can be woken, since systemd gave no answer within ${String(reach.silentFor)}`,
      below: [
        'it may be busy, and the next turn asks again',
        'solve = if it stays so, see what it is at, with `systemctl --user status`',
      ],
    };
  return {
    text: `${count} here cannot be woken, since systemd of this person's own does not answer`,
    below: [
      `it said = ${reach.why}`,
      'solve = have one up, with `loginctl enable-linger`, then run rhx init',
    ],
  };
};
