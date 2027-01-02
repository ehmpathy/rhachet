import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import { asMechSockCauseText } from '@src/domain.operations/mech/triggs/socks/asMechSockCauseText';
import { asMechSockForCloneFlag } from '@src/domain.operations/mech/triggs/socks/asMechSockForCloneFlag';
import { getOneMechSockCloneOfSerial } from '@src/domain.operations/mech/triggs/socks/getOneMechSockCloneOfSerial';
import { asCountText } from '@src/utils/asCountText';

import { asMechSockPairAbout } from './asMechSockPairAbout';
import { asMechSockPairText } from './asMechSockPairText';
import { asMechSockPrintedNodes } from './asMechSockPrintedNodes';
import type { MechNoticeLook } from './genMechNoticeLook';
import {
  getAllMechSockPairsOpen,
  type MechSockPairOpen,
} from './getAllMechSockPairsOpen';
import { getOneMechSockWayBack } from './getOneMechSockWayBack';

/** how many are named one by one */
const EXIDS_MOST = 3;

/**
 * .what = the events that a sock's skill gave up on, one fact per sock, skill, and recipient
 * .why = no one runs them again by itself, so someone has to choose: once more, or no more
 *
 * .note = it says to cure what the last one printed first: a try at the same fault only spends one more (F264)
 * .note = where their trigg is gone, it says how to get one back first: till then an `--again` is refused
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
    const cloneSeen =
      clone === null
        ? null
        : getOneMechSockCloneOfSerial({
            repoPath: look.cli.gitroot,
            serial: clone,
          });
    const forClone = asMechSockForCloneFlag({
      clone,
      found:
        cloneSeen === null || isCloneGone ? null : { slug: cloneSeen.slug },
    })
      .flatMap((flag) => [` ${flag}`])
      .join('');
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
        lastAsk: pair.ask,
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
            text: `${asMechSockPairText({ pair, clone: cloneSeen })} · ${asCountText({ count: failed.length, of: 'event' })} failed`,
            below: [
              // a pair with no trigg has said that it is gone already
              ...(last.at.cause === 'trigg-gone' && !pair.installed
                ? []
                : [
                    `the last one's reason = ${last.at.cause ? asMechSockCauseText({ cause: last.at.cause }) : 'not known'}`,
                  ]),
              ...asMechSockPrintedNodes({ at: last.at }),
              `events = ${named.join(', ')}${more > 0 ? `, and ${more} more` : ''}`,
              ...(isCloneGone
                ? ['the clone they were for is gone, so no one can have them']
                : [
                    {
                      text: asFixText({ pair, last }, look),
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

/** what comes before the `--again`, which is refused till that is done */
const asFixText = (
  input: {
    pair: MechSockPairOpen;
    last: MechSockPairOpen['events'][number];
  },
  look: MechNoticeLook,
): string => {
  const { pair, last } = input;
  const { recipient, installed } = pair;
  const isGone = last.at.cause === 'trigg-gone';
  const { word } =
    installed && !isGone
      ? ({ word: 'ready' } as const)
      : getOneMechSockWayBack({ recipient, event: last.event }, look);
  const install = 'run rhx init --mechs socks';
  const steps = [
    ...(isGone ? [] : ['cure that first']),
    ...{
      ready: [],
      'to-install': [install],
      'to-declare': ['let a role here have this sock again', install],
    }[word],
  ];
  return steps.length === 0
    ? 'solve = a trigg here can have them again. run them once more, with'
    : `solve = ${steps.join(', then ')}, and only then run them once more, with`;
};
