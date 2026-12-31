import type { IsoTimeStamp } from 'iso-time';
import { z } from 'zod';

import { MECH_BUDGET_KEYS_LISTED } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechBudgetStrike } from '@src/domain.objects/mech/MechBudgetStrike';
import { schemaOfIsoTimeStamp } from '@src/infra/time/schemaOfIsoTimeStamp';

/** an amount with its unit, or a duration: what a limit and a figure each read as */
const schemaOfFigure = z
  .string()
  .regex(/^([A-Za-z/]+ \d+(\.\d+)?|P[0-9.DHMSTWY]+)$/);

export const schemaOfMechStamp: z.ZodObject<{
  occurredAt: z.ZodType<IsoTimeStamp>;
  by: z.ZodObject<{
    actor: z.ZodNullable<z.ZodString>;
    clone: z.ZodNullable<z.ZodString>;
  }>;
}> = z.object({
  occurredAt: schemaOfIsoTimeStamp,
  by: z.object({
    actor: z.string().nullable(),
    clone: z.string().nullable(),
  }),
});

const schemaOfLimit = z.object({ value: schemaOfFigure, from: z.string() });

const schemaOfBreach = z.object({
  kind: z.literal('invocation'),
  key: z
    .string()
    .refine((key) => MECH_BUDGET_KEYS_LISTED.some((one) => one === key)),
  used: schemaOfFigure,
  limit: schemaOfLimit,
});

const schemaOfStrike = schemaOfMechStamp.extend({ record: z.string() }).and(
  z.union([
    schemaOfBreach.extend({
      also: z.array(schemaOfBreach),
      slowed: z
        .object({
          byBudget: z.record(z.string(), schemaOfFigure),
          byBox: schemaOfFigure.nullable(),
        })
        .nullable(),
    }),
    z.object({
      kind: z.literal('box'),
      key: z.literal('iron.ram.size'),
      killed: schemaOfFigure,
      limit: schemaOfLimit,
    }),
    z.object({
      kind: z.literal('box'),
      key: z.literal('proc.depth'),
      used: schemaOfFigure,
      limit: schemaOfLimit,
    }),
    z.object({ kind: z.literal('orphan'), left: z.array(z.string()) }),
  ]),
);

/**
 * .what = is it a strike, each part of it there?
 * .why = strikes are read off the disk, and a crash, a person, or a newer rhachet may have written there
 */
export const isMechBudgetStrike = (value: unknown): value is MechBudgetStrike =>
  schemaOfStrike.safeParse(value).success;
