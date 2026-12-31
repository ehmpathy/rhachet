import { ConstraintError } from 'helpful-errors';
import type { IsoTimeStamp } from 'iso-time';

import {
  daoMechNotice,
  type MechNoticesPlace,
} from '@src/access/daos/daoMechNotice';
import { asHookFaultFieldLines } from '@src/domain.operations/init/hooks/asHookFaultFieldLines';
import type { InitStepFault } from '@src/domain.operations/init/InitStepFault';
import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

/**
 * .what = have each stop say which steps of the last init broke; with none, no stop says so
 * .why = an init goes on past a step that breaks, so its exit is 0. whoever ran it may not have read its stderr, an
 *   install least of all
 */
export const setMechInitNotice = (input: {
  place: MechNoticesPlace;
  broke: InitStepFault[];
  occurredAt: IsoTimeStamp;
}): void => {
  const { place, broke, occurredAt } = input;
  if (broke.length > 0) {
    const isOurs = broke.some(
      ({ error }) => !(error instanceof ConstraintError),
    );
    const text = [
      '⚡ the last rhx init went on without a step that broke',
      ...asTreeNodeLines({
        nodes: [
          ...broke.flatMap(({ step, error }) => [
            { text: step, below: asWhyLines({ error }) },
          ]),
          isOurs
            ? 'run rhx init again; if it recurs, it is a flaw of rhachet, so report it'
            : 'once that is mended, run rhx init again',
        ],
        indent: '   ',
      }),
    ].join('\n');
    daoMechNotice.set({
      place,
      notice: { kind: 'init-failed', occurredAt, text },
    });
    return;
  }
  for (const { path, notice } of daoMechNotice.get.all({ place }))
    if (notice.kind === 'init-failed') daoMechNotice.del({ path });
};

/**
 * .what = why a step broke: its first line, and each field with the fix where whoever reads it can mend it
 */
const asWhyLines = (input: { error: Error }): string[] => {
  const { error } = input;
  const [first = ''] = asErrorClassText({ error }).split('\n');
  return error instanceof ConstraintError
    ? [first, ...asHookFaultFieldLines({ error })]
    : [first];
};
