import type { IsoDuration } from 'iso-time';
import { given, then, when } from 'test-fns';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { MECH_RECORD_SIZES } from '@src/domain.objects/mech/MECH_RECORD_SIZES';
import { asMechBudgetAmount } from '@src/domain.operations/mech/budget/asMechBudgetAmount';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';

import { execFileSync } from 'node:child_process';
import { getOneMechGatePath } from './getOneMechGatePath';

/** those the gate has a use for, beside all of the group `gate` */
const SHARED = [
  'recordSize',
  'ledgerCheckEvery',
  'refusedCountSize',
  'hookRoomWait',
  'sockWaitTold',
  'sliceWait',
  'sliceRetryEvery',
  'engineWait',
];

describe('mech.gate limits', () => {
  given('[case1] the limits that the gate says', () => {
    const { path } = getOneMechGatePath();
    const said = Object.fromEntries(
      execFileSync(path ?? '', ['limits'])
        .toString('utf8')
        .split('\n')
        .filter((line) => line.length > 0)
        .flatMap((line): [string, number][] => {
          const [name = '', count] = line.split('\t');
          return [[name, Number(count)]];
        }),
    );

    when('[t0] each is set beside the one of the package', () => {
      then('each figure of its own is the one in MECH_BUILTIN_LIMITS', () => {
        const all = Object.assign({}, ...Object.values(MECH_BUILTIN_LIMITS));
        const names = [...Object.keys(MECH_BUILTIN_LIMITS.gate), ...SHARED];
        const expected = Object.fromEntries(
          names.flatMap((name) => [[name, asCount(all[name])]]),
        );
        expect(
          Object.fromEntries(
            Object.entries(said).filter(
              ([name]) => !name.startsWith('record.'),
            ),
          ),
        ).toEqual(expected);
      });

      then('the most of each field is the one in MECH_RECORD_SIZES', () => {
        const expected = Object.fromEntries(
          Object.entries(MECH_RECORD_SIZES).flatMap(([name, size]) => [
            [`record.${name}`, asCount(size)],
          ]),
        );
        expect(
          Object.fromEntries(
            Object.entries(said).filter(([name]) => name.startsWith('record.')),
          ),
        ).toEqual(expected);
      });
    });

    when('[t1] all the fields are at their most', () => {
      then('they fit in one record', () => {
        const { of, ...once } = MECH_RECORD_SIZES;
        const long = Object.values(once).reduce(
          (sum, size) => sum + asCount(size),
          2 * asCount(of),
        );
        const most = asCount(MECH_BUILTIN_LIMITS.ledger.recordSize);
        expect(long + 2304).toBeLessThan(most);
      });
    });
  });
});

/** a figure as the gate has it: ms, bytes, or plain */
const asCount = (figure: number | IsoDuration | IsoQuant): number =>
  typeof figure === 'number' ? figure : asMechBudgetAmount({ value: figure });
