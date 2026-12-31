import type { IsoDuration } from 'iso-time';

import { asHookDispatchRulesFromManifestText } from '@src/domain.operations/brains/dispatch/asHookDispatchRulesFromManifestText';

import { existsSync, readFileSync } from 'node:fs';
import { asCloneExchangeIntakeConsumerOfRule } from './asCloneExchangeIntakeConsumerOfRule';

/**
 * .what = the intake consumers a hook dispatch manifest declares, in manifest order
 * .why = a role declares a consumer as one Stop line whose matcher is `intake:<slug>`; the intake step
 *   runs those lines, and the dispatcher's rule loop skips them
 *
 * .note = an absent manifest declares none
 */
export const getAllCloneExchangeIntakeConsumersOfManifest = (input: {
  manifestPath: string;
}): {
  slug: string;
  author: string;
  command: string;
  timeout: IsoDuration;
}[] => {
  if (!existsSync(input.manifestPath)) return [];
  return asHookDispatchRulesFromManifestText({
    text: readFileSync(input.manifestPath, 'utf8'),
    path: input.manifestPath,
  }).flatMap((rule) => {
    const consumer = asCloneExchangeIntakeConsumerOfRule({ rule });
    return consumer ? [consumer] : [];
  });
};
