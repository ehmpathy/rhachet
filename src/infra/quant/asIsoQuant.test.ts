import { ConstraintError } from 'helpful-errors';
import { getError } from 'test-fns';

import { asIsoQuant } from './asIsoQuant';
import {
  ISO_QUANT_FAMILIES,
  ISO_QUANT_UNITS,
  type IsoQuant,
  type IsoQuantFamily,
} from './IsoQuant';

const CASES_FIT: Array<{
  description: string;
  given: { value: string; family: IsoQuantFamily };
}> = [
  ...Object.entries(ISO_QUANT_UNITS).flatMap(([family, units]) =>
    Object.keys(units).flatMap((unit) => ({
      description: `each unit: ${unit} 3`,
      given: { value: `${unit} 3`, family: family as IsoQuantFamily },
    })),
  ),
  {
    description: 'a part of a core',
    given: { value: 'CORE 0.5', family: 'CORE' },
  },
  {
    description: 'a part of a large unit',
    given: { value: 'GiB 1.5', family: 'B' },
  },
  { description: 'a size of zero', given: { value: 'B 0', family: 'B' } },
  {
    description: 'the largest count there is',
    given: { value: 'B 9007199254740991', family: 'B' },
  },
];

const CASES_REFUSED: Array<{
  description: string;
  given: { value: unknown; family: IsoQuantFamily };
  expect: { lack: string; fit: string };
}> = [
  {
    description: 'a bare number',
    given: { value: 256, family: 'B' },
    expect: { lack: 'it has no unit', fit: 'MiB 256' },
  },
  {
    description: 'a bare number, as text',
    given: { value: '64', family: 'TASK' },
    expect: { lack: 'it has no unit', fit: 'TASK 64' },
  },
  {
    description: 'a decimal size, which is not iec',
    given: { value: 'MB 256', family: 'B' },
    expect: {
      lack: 'its unit is none of B, KiB, MiB, GiB, TiB',
      fit: 'MiB 256',
    },
  },
  {
    description: 'the unit last',
    given: { value: '2gb', family: 'B' },
    expect: {
      lack: 'it has to be a unit, a space, and a number',
      fit: 'GiB 2',
    },
  },
  {
    description: 'a unit of another family',
    given: { value: 'TASK 4', family: 'CORE' },
    expect: { lack: 'its unit is not CORE', fit: 'CORE 4' },
  },
  {
    description: 'a size where a size per time is due',
    given: { value: 'MiB 50', family: 'B/s' },
    expect: {
      lack: 'its unit is none of B/s, KiB/s, MiB/s, GiB/s, TiB/s',
      fit: 'MiB/s 50',
    },
  },
  {
    description: 'a unit named as a key of every object',
    given: { value: 'constructor 5', family: 'TASK' },
    expect: { lack: 'its unit is not TASK', fit: 'TASK 5' },
  },
  {
    description: 'zero, where it is no amount',
    given: { value: 'TASK 0', family: 'TASK' },
    expect: { lack: 'it has to be above zero', fit: 'TASK 64' },
  },
  {
    description: 'no core at all',
    given: { value: 'CORE 0', family: 'CORE' },
    expect: { lack: 'it has to be above zero', fit: 'CORE 2' },
  },
  {
    description: 'below zero',
    given: { value: 'MiB -5', family: 'B' },
    expect: {
      lack: 'it has to be a unit, a space, and a number',
      fit: 'MiB 256',
    },
  },
  {
    description: 'half a task',
    given: { value: 'TASK 1.5', family: 'TASK' },
    expect: { lack: 'it has to be a whole number', fit: 'TASK 64' },
  },
  {
    description: 'less than a byte',
    given: { value: 'B 0.5', family: 'B' },
    expect: { lack: 'it is less than one byte', fit: 'MiB 256' },
  },
  {
    description: '2^53, past what is counted exactly',
    given: { value: 'B 9007199254740992', family: 'B' },
    expect: { lack: 'it is more than can be counted', fit: 'MiB 256' },
  },
  {
    description: 'text',
    given: { value: 'a lot', family: 'B' },
    expect: {
      lack: 'it has to be a unit, a space, and a number',
      fit: 'MiB 256',
    },
  },
  {
    description: 'a line break at its end',
    given: { value: 'MiB 256\n', family: 'B' },
    expect: {
      lack: 'it has to be a unit, a space, and a number',
      fit: 'MiB 256',
    },
  },
  {
    description: 'null',
    given: { value: null, family: 'B' },
    expect: { lack: 'it is not text', fit: 'MiB 256' },
  },
];

describe('asIsoQuant', () => {
  CASES_FIT.forEach((thisCase) =>
    test(`fits: ${thisCase.description}`, () => {
      expect(asIsoQuant(thisCase.given)).toEqual(thisCase.given.value);
    }),
  );

  CASES_REFUSED.forEach((thisCase) =>
    test(`refused, with a value that fits: ${thisCase.description}`, async () => {
      const error = await getError(() => asIsoQuant(thisCase.given));
      expect(error).toBeInstanceOf(ConstraintError);
      expect(error.message).toContain(thisCase.expect.lack);
      expect(error.message).toContain(`write '${thisCase.expect.fit}'`);

      // what it says to write is read
      const { fit } = thisCase.expect;
      expect(asIsoQuant({ value: fit, family: thisCase.given.family })).toEqual(
        fit,
      );
    }),
  );

  test('the sample of each family is an amount of it', () => {
    for (const [family, { sample }] of Object.entries(ISO_QUANT_FAMILIES))
      expect(
        asIsoQuant({ value: sample, family: family as IsoQuantFamily }),
      ).toEqual(sample);
  });

  test('a unit of another family does not compile', () => {
    const size: IsoQuant<'B'> = 'MiB 256';
    // @ts-expect-error: a decimal size is no unit here
    const sizeDecimal: IsoQuant<'B'> = 'MB 256';
    // @ts-expect-error: a task is no size
    const sizeOfTasks: IsoQuant<'B'> = 'TASK 4';
    expect([size, sizeDecimal, sizeOfTasks]).toHaveLength(3);
  });
});
