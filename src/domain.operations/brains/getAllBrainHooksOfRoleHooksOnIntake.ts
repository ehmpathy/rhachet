import { ConstraintError } from 'helpful-errors';

import { BrainHook } from '@src/domain.objects/BrainHook';
import { BrainHookFilter } from '@src/domain.objects/BrainHookFilter';
import type { RoleHookOnIntake } from '@src/domain.objects/RoleHookOnIntake';
import {
  HOOK_DISPATCH_INTAKE_MATCHER_PREFIX,
  HOOK_DISPATCH_INTAKE_SLUG_PATTERN,
} from '@src/domain.operations/brains/dispatch/constants';

/**
 * .what = another consumer of the list that shares one field's value with the consumer at a position
 */
const getOneTwinConsumer = (input: {
  consumers: RoleHookOnIntake[];
  at: number;
  key: 'slug' | 'command';
}): RoleHookOnIntake | undefined =>
  input.consumers.find(
    (other, atOther) =>
      atOther !== input.at &&
      other[input.key] === input.consumers[input.at]![input.key],
  );

/**
 * .what = the commands of every consumer that uses one slug
 */
const getAllCommandsOfConsumersWithSlug = (input: {
  consumers: RoleHookOnIntake[];
  slug: string;
}): string[] =>
  input.consumers
    .filter((consumer) => consumer.slug === input.slug)
    .flatMap((consumer) => [consumer.command]);

/**
 * .what = the Stop hooks one role's intake consumers declare
 * .why = a consumer lands as one Stop line whose matcher is `intake:<slug>`; the dispatcher's intake step
 *   runs it behind its cursor, and the rule loop skips it
 *
 * .note = a slug is the cursor key, so each must be a plain slug, unique per role
 * .note = a command is the hook's identity beside its author and event, so two consumers of one role may
 *   not share a command, or one would shadow the other
 */
export const getAllBrainHooksOfRoleHooksOnIntake = (input: {
  consumers: RoleHookOnIntake[];
  author: string;
}): BrainHook[] => {
  input.consumers.forEach((consumer, at) => {
    if (!HOOK_DISPATCH_INTAKE_SLUG_PATTERN.test(consumer.slug))
      throw new ConstraintError(
        `a consumer slug is lowercase words joined by dashes, not '${consumer.slug}'`,
        {
          hint: 'rename it in Role.build hooks.onIntake; the slug names the cursor file',
          role: input.author,
          slug: consumer.slug,
        },
      );

    const twinSlug = getOneTwinConsumer({
      consumers: input.consumers,
      at,
      key: 'slug',
    });
    if (twinSlug)
      throw new ConstraintError(
        `two consumers share the slug '${consumer.slug}'`,
        {
          hint: 'a slug is the cursor key, so each must be unique per role; rename one in Role.build hooks.onIntake',
          role: input.author,
          commands: getAllCommandsOfConsumersWithSlug({
            consumers: input.consumers,
            slug: consumer.slug,
          }),
        },
      );

    const twinCommand = getOneTwinConsumer({
      consumers: input.consumers,
      at,
      key: 'command',
    });
    if (twinCommand)
      throw new ConstraintError(
        'two consumers share one command, so one would shadow the other',
        {
          hint: 'give each consumer its own command, or declare one consumer',
          role: input.author,
          command: consumer.command,
          slugs: [consumer.slug, twinCommand.slug],
        },
      );
  });

  return input.consumers.flatMap((consumer) => [
    new BrainHook({
      author: input.author,
      event: 'onStop',
      command: consumer.command,
      timeout: consumer.timeout,
      filter: new BrainHookFilter({
        what: `${HOOK_DISPATCH_INTAKE_MATCHER_PREFIX}${consumer.slug}`,
      }),
    }),
  ]);
};
