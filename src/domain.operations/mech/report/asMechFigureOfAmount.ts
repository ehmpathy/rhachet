import type { IsoDuration } from 'iso-time';

import {
  MECH_BUDGET_KEYS,
  type MechBudgetKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import { asIsoQuantOfCount } from '@src/infra/quant/asIsoQuantOfCount';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';
import { asIsoDurationOfMs } from '@src/infra/time/asIsoDurationOfMs';

/**
 * .what = a bare number of one key → its figure, with its unit: the way back from asMechBudgetAmount
 * .why = a report adds and ranks numbers, and says each with its unit
 */
export const asMechFigureOfAmount = (input: {
  key: MechBudgetKey;
  amount: number;
}): IsoDuration | IsoQuant => {
  const { unit } = MECH_BUDGET_KEYS[input.key];
  return unit === 'duration'
    ? asIsoDurationOfMs({ ms: input.amount })
    : asIsoQuantOfCount({ count: input.amount, family: unit });
};
