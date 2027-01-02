import { asIsoTimeStamp } from 'iso-time';

import type { MechBudgetStrike } from '@src/domain.objects/mech/MechBudgetStrike';

/**
 * .what = a strike at a moment of one day, `14:02`, as a cpu budget that broke leaves it
 */
export const genSampleMechStrike = (input: {
  at: string;
  record?: string;
  used?: `PT${number}S`;
  clone?: string;
}): MechBudgetStrike => ({
  occurredAt: asIsoTimeStamp(`2026-12-29T${input.at}:00.000Z`),
  by: { actor: null, clone: input.clone ?? null },
  record: input.record ?? `0a1b2c3d-${input.at.replace(':', '')}-1`,
  kind: 'invocation',
  key: 'time.cpu',
  used: input.used ?? 'PT1.18S',
  limit: { value: 'PT1S', from: 'skill' },
  also: [],
  slowed: { byBudget: {}, byBox: 'PT0S' },
});
