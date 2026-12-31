import { ConstraintError } from 'helpful-errors';

import { getAllCloneExchangeIntakeConsumersOfManifest } from './getAllCloneExchangeIntakeConsumersOfManifest';

/**
 * .what = the declared consumer a slug names
 * .why = a read or a cursor move for a consumer no role declares is a typo, so it fails loud with the
 *   declared slugs named
 */
export const getOneCloneExchangeIntakeConsumer = (input: {
  manifestPath: string;
  consumer: string;
}): { slug: string; author: string } => {
  const consumers = getAllCloneExchangeIntakeConsumersOfManifest({
    manifestPath: input.manifestPath,
  });
  const found = consumers.find((consumer) => consumer.slug === input.consumer);
  if (found) return found;
  throw new ConstraintError(
    `no role declares a consumer named '${input.consumer}'`,
    {
      hint: `declared consumers: ${consumers.flatMap((consumer) => [consumer.slug]).join(', ') || 'none'}; see them with \`rhx clone intake get\``,
      consumer: input.consumer,
    },
  );
};
