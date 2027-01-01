import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import { asMechFaultLines } from '@src/domain.operations/mech/manifest/asMechFaultLines';

import type { MechNoticeLook } from './genMechNoticeLook';

/**
 * .what = each mistake in a manifest here: a `mech.yml`, a mod, the repo's own file, or `actors.yml`
 * .why = a fault never stops the work, so it is told at the stop, where no one can miss it (`[i020]`)
 *
 * .note = one in a package is for the person: no clone here can mend it
 * .note = one that kept a trigg out needs an init once it is mended, so its one text has the whole cure (F255).
 *   an upgrade of a package runs one by itself
 */
export const getAllMechNoticesOfFaults = (
  look: MechNoticeLook,
): MechNoticeFact[] =>
  look.mechs.faults.flatMap((fault): MechNoticeFact[] => {
    const { answer, file, line, place, what, owner } = fault;
    return [
      {
        // never its line, and of a file that won't parse the file alone, since that text has a line in it (F264)
        about: answer === 'unread' ? file : [file, place, what].join('\n'),
        lastAsk: null,
        stand: 'tell',
        files: [],
        whose: { kind: 'everyone' },
        to: owner === 'here' ? 'brain' : 'person',
        said: {
          kind: 'node',
          node: {
            text: line === null ? file : `${file}:${line}`,
            below: [
              ...asMechFaultLines({ fault }),
              ...(answer === 'skipped' && owner === 'here'
                ? ['then run rhx init']
                : []),
            ],
          },
        },
      },
    ];
  });
