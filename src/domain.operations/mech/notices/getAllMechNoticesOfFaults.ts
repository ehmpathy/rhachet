import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import { asMechFaultLines } from '@src/domain.operations/mech/manifest/asMechFaultLines';

import type { MechNoticeLook } from './genMechNoticeLook';

/**
 * .what = each mistake in a manifest that is this repo's to mend: a `mech.yml` of its own role, a mod, its budget
 *   file, or `actors.yml`
 * .why = a fault never stops the work, so it is told at the stop, where no one can miss it (`[i020]`)
 *
 * .note = one in a package is told to no one here, since no one here can mend it (`[i021]`, F480): the package's
 *   own build refuses it, and `rhx init` names it
 * .note = one that kept a trigg out needs an init once it is mended, so its one text has the whole cure (F255)
 */
export const getAllMechNoticesOfFaults = (
  look: MechNoticeLook,
): MechNoticeFact[] =>
  look.mechs.faults.flatMap((fault): MechNoticeFact[] => {
    const { answer, file, line, place, what, owner } = fault;
    if (owner !== 'here') return [];
    return [
      {
        // never its line, and of a file that won't parse the file alone, since that text has a line in it (F264)
        about: answer === 'unread' ? file : [file, place, what].join('\n'),
        lastAsk: null,
        stand: 'tell',
        files: [],
        whose: { kind: 'everyone' },
        to: 'brain',
        said: {
          kind: 'node',
          node: {
            text: line === null ? file : `${file}:${line}`,
            below: [
              ...asMechFaultLines({ fault }),
              ...(answer === 'skipped' ? ['then run rhx init'] : []),
            ],
          },
        },
      },
    ];
  });
