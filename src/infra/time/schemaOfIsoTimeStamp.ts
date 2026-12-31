import { type IsoTimeStamp, isIsoTimeStamp } from 'iso-time';
import { z } from 'zod';

/**
 * .what = a moment, as a file has it, typed as one once it is read
 */
export const schemaOfIsoTimeStamp: z.ZodType<IsoTimeStamp> =
  z.custom<IsoTimeStamp>(
    (value) => typeof value === 'string' && isIsoTimeStamp(value),
  );
