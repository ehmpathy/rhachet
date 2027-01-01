import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import { getOneSystemdUserReach } from '@src/infra/systemd/getOneSystemdUserReach';
import { asCountText } from '@src/utils/asCountText';

import type { MechNoticeLook } from './genMechNoticeLook';

/**
 * .what = that this box can't wake a cron or a sock, or can't once its person logs out; none where it can, or
 *   where no trigg here needs it
 * .why = a cron that never runs says naught by itself
 *
 * .note = for the person: a user manager and its linger are theirs to have, and no clone's
 */
export const getAllMechNoticesOfBox = async (
  look: MechNoticeLook,
): Promise<MechNoticeFact[]> => {
  const { declared } = look.view;
  if (declared.length === 0 || look.platform !== 'linux') return [];
  const reach = await getOneSystemdUserReach({
    path: look.path,
    wait: MECH_BUILTIN_LIMITS.box.unitWait,
  });
  if (reach.word === 'always') return [];
  const count = asCountText({ count: declared.length, of: 'trigg' });
  return [
    {
      about: reach.word,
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
        node:
          reach.word === 'none'
            ? {
                text: `${count} here cannot be woken, since systemd of this person's own does not answer`,
                below: [
                  `it said = ${reach.why}`,
                  'solve = have one up, with `loginctl enable-linger`, then run rhx init',
                ],
              }
            : {
                text: `${count} here run till this person's last logout, and not past it`,
                below: ['solve = loginctl enable-linger'],
              },
      },
    },
  ];
};
