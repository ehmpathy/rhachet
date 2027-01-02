/**
 * .what = each unit, under the family it measures, with how many of the family's base unit it is
 * .why = the type, the casts, and each message read this one table, so a unit is added in one place
 *
 * .note = sizes are iec: `MiB` is 1024², and there is no `MB`
 */
export const ISO_QUANT_UNITS = {
  CORE: { CORE: 1 },
  B: {
    B: 1,
    KiB: 1024,
    MiB: 1024 ** 2,
    GiB: 1024 ** 3,
    TiB: 1024 ** 4,
  },
  'B/s': {
    'B/s': 1,
    'KiB/s': 1024,
    'MiB/s': 1024 ** 2,
    'GiB/s': 1024 ** 3,
    'TiB/s': 1024 ** 4,
  },
  TASK: { TASK: 1 },
  'EVENT/min': { 'EVENT/min': 1 },
} as const;

/**
 * .what = what a quant measures: cores, a size, a size per time, tasks, or events per minute
 */
export type IsoQuantFamily = keyof typeof ISO_QUANT_UNITS;

/**
 * .what = the units of one family
 */
export type IsoQuantUnitOf<TFamily extends IsoQuantFamily> = {
  [K in TFamily]: keyof (typeof ISO_QUANT_UNITS)[K] & string;
}[TFamily];

/**
 * .what = an amount with its unit in front, `'MiB 256'`
 * .why = no reader has to ask "256 of what?", and a unit of another family won't compile
 */
export type IsoQuant<TFamily extends IsoQuantFamily = IsoQuantFamily> =
  `${IsoQuantUnitOf<TFamily>} ${number}`;

/**
 * .what = what an amount of each family may be: which is the least, whether a part of one counts,
 *   and a unit and a value to show where one is asked for
 *
 * .note = `least` is in the family's base unit. a size may be zero, since a skill may be let to
 *   write naught; where a zero makes no sense for one budget key, that key's own table says so
 * .note = `parts` is `none` where half of one is no amount: a task, an event
 */
export const ISO_QUANT_FAMILIES = {
  CORE: { least: 'above-zero', parts: 'some', sample: 'CORE 2' },
  B: { least: 'zero', parts: 'some', sample: 'MiB 256' },
  'B/s': { least: 'above-zero', parts: 'some', sample: 'MiB/s 50' },
  TASK: { least: 'above-zero', parts: 'none', sample: 'TASK 64' },
  'EVENT/min': { least: 'above-zero', parts: 'none', sample: 'EVENT/min 120' },
} as const satisfies {
  [K in IsoQuantFamily]: {
    least: 'zero' | 'above-zero';
    parts: 'some' | 'none';
    sample: IsoQuant<K>;
  };
};
