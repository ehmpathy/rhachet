import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import { asCountText } from '@src/utils/asCountText';

import { asMechSockPairAbout } from './asMechSockPairAbout';
import { asMechSockPairText } from './asMechSockPairText';
import { asMechSockPrintedNodes } from './asMechSockPrintedNodes';
import type { MechNoticeLook } from './genMechNoticeLook';
import { getAllMechSockPairsOpen } from './getAllMechSockPairsOpen';

/** how many are named one by one */
const EXIDS_MOST = 3;

/**
 * .what = the events that a sock's skill gave up on, one fact per sock, skill, and recipient
 * .why = no one runs them again by itself, so someone has to choose: once more, or no more
 *
 * .note = it says to cure what the last one printed first: a try at the same fault only spends one more (F264)
 * .note = where the clone they were for is gone, no one can have them any more, so the `del` is all there is (F265)
 */
export const getAllMechNoticesOfEventsFailed = (
  look: MechNoticeLook,
): MechNoticeFact[] =>
  getAllMechSockPairsOpen(look).flatMap((pair): MechNoticeFact[] => {
    const failed = pair.events.filter(({ at }) => at.status === 'failed');
    const last = failed.at(-1);
    if (!last) return [];
    const { trigg, clone } = pair.recipient;
    const isCloneGone =
      clone !== null &&
      !look.view.clones.some(({ serial }) => serial === clone);
    const forClone = clone === null ? '' : ` --for-clone @:${clone}`;
    const named = failed
      .slice(-EXIDS_MOST)
      .flatMap(({ event }) => [event.exid]);
    const more = failed.length - named.length;
    const del = {
      text: 'be told of them no more, with',
      below: [`rhx del ${trigg} --status failed${forClone}`],
    };
    return [
      {
        about: asMechSockPairAbout({ pair }),
        mark: pair.ask,
        whose:
          clone === null || isCloneGone
            ? { kind: 'everyone' }
            : { kind: 'clone', clone },
        to: 'brain',
        stand: 'tell',
        files: [],
        said: {
          kind: 'node',
          node: {
            text: `${asMechSockPairText({ pair })} · ${asCountText({ count: failed.length, of: 'event' })} failed`,
            below: [
              `the last one's why = ${last.at.cause ?? 'not known'}`,
              ...asMechSockPrintedNodes({ at: last.at }),
              `events = ${named.join(', ')}${more > 0 ? `, and ${more} more` : ''}`,
              ...(isCloneGone
                ? ['the clone they were for is gone, so no one can have them']
                : [
                    {
                      text: 'fix: cure that first, and only then run them once more, with',
                      below: [
                        `rhx set ${trigg} --status failed --again${forClone}`,
                      ],
                    },
                  ]),
              del,
            ],
          },
        },
      },
    ];
  });
