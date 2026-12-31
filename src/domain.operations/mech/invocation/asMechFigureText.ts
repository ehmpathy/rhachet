import { asDurationInWords, type IsoDuration, toMilliseconds } from 'iso-time';

import { asIsoQuantOfCount } from '@src/infra/quant/asIsoQuantOfCount';
import { asQuantCount } from '@src/infra/quant/asQuantCount';
import {
  ISO_QUANT_UNITS,
  type IsoQuant,
  type IsoQuantFamily,
} from '@src/infra/quant/IsoQuant';

/**
 * .what = a figure that was measured, as a person reads one: `PT1.18S` → `1.18s`, `B 1688207360` → `MiB 1610`
 *
 * .note = a limit is never told by this: it is told as its author wrote it
 */
export const asMechFigureText = (input: {
  figure: IsoDuration | IsoQuant;
}): string => {
  const { figure } = input;
  if (!isIsoQuant(figure)) return asSpanText({ span: figure });
  const [unit = ''] = figure.split(' ');
  const family = FAMILIES.find((one) => unit in ISO_QUANT_UNITS[one]) ?? 'B';
  const count = asQuantCount({ quant: figure });

  // the kernel counts ram in pages, so each figure is whole in KiB: exact, and with digits no one reads
  const isLarge = (family === 'B' || family === 'B/s') && count >= 10 * MIB;
  return asIsoQuantOfCount({
    count: isLarge ? Math.round(count / MIB) * MIB : count,
    family,
  });
};

const MIB = asQuantCount({ quant: 'MiB 1' });

const FAMILIES: IsoQuantFamily[] = Object.keys(ISO_QUANT_UNITS).filter(
  (family): family is IsoQuantFamily => family in ISO_QUANT_UNITS,
);

/** a duration in letters begins with a `P`, and no unit does */
const isIsoQuant = (figure: IsoDuration | IsoQuant): figure is IsoQuant =>
  typeof figure === 'string' && !figure.startsWith('P');

/** to the hundredth of a second; past a minute to the second, and past an hour to the minute */
const asSpanText = (input: { span: IsoDuration }): string => {
  const ms = toMilliseconds(input.span);
  if (ms < 59_995) return `${Math.round(ms / 10) / 100}s`;
  const inAll = Math.round(ms / 1000);
  const hours = Math.floor(inAll / 3600);
  const minutes = Math.floor((inAll % 3600) / 60);
  const seconds = inAll % 60;
  return asDurationInWords(
    hours > 0 ? { hours, minutes } : { minutes, seconds },
  );
};
