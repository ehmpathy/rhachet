import type { IsoDuration } from 'iso-time';

import type { MechOverhead } from '@src/domain.objects/mech/MechInvocationRecord';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';

/**
 * .what = what the watch itself used for one record; each part that is left out is a calm one's
 * .why = a test of a report says which figures it is about, and no more
 */
export const genSampleMechOverhead = (
  input: { cpu?: IsoDuration; ram?: IsoQuant<'B'> } = {},
): MechOverhead => ({
  time: { cpu: input.cpu ?? 'PT0.004S' },
  iron: { ram: { size: { max: input.ram ?? 'MiB 2' } } },
});
