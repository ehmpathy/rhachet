import { ConstraintError } from 'helpful-errors';
import type { IsoDuration } from 'iso-time';

import {
  HOOK_DISPATCH_INTAKE_MATCHER_PREFIX,
  HOOK_DISPATCH_INTAKE_SLUG_PATTERN,
} from '@src/domain.operations/brains/dispatch/constants';

/**
 * .what = the consumer a hook dispatch rule declares, or null when the rule is no intake consumer
 * .why = a consumer is one Stop line whose matcher is `intake:<slug>`; the slug is the cursor key
 */
export const asCloneExchangeIntakeConsumerOfRule = (input: {
  rule: {
    event: string;
    matcher: string;
    author: string;
    command: string;
    timeoutSeconds: number;
  };
}): {
  slug: string;
  author: string;
  command: string;
  timeout: IsoDuration;
} | null => {
  const { rule } = input;
  if (rule.event !== 'Stop') return null;
  if (!rule.matcher.startsWith(HOOK_DISPATCH_INTAKE_MATCHER_PREFIX))
    return null;

  // the slug names a cursor file, so a hand-edited manifest line never reaches a path outside the intake dir
  const slug = rule.matcher.slice(HOOK_DISPATCH_INTAKE_MATCHER_PREFIX.length);
  if (!HOOK_DISPATCH_INTAKE_SLUG_PATTERN.test(slug))
    throw new ConstraintError(
      `an intake consumer slug is lowercase words joined by dashes, not '${slug}'`,
      {
        consumer: rule.matcher,
        hint: 'rename the consumer in Role.build hooks.onIntake, then run `rhx init --hooks` to rewrite the manifest',
      },
    );

  // a timer fed a non-finite or non-positive time fires at once and kills the consumer before it reads
  if (!Number.isFinite(rule.timeoutSeconds) || rule.timeoutSeconds <= 0)
    throw new ConstraintError('an intake consumer declares no valid timeout', {
      consumer: rule.matcher,
      timeoutSeconds: String(rule.timeoutSeconds),
      hint: "declare `timeout` as a positive duration in Role.build hooks.onIntake (e.g. 'PT5S'), then run `rhx init --hooks`",
    });
  return {
    slug,
    author: rule.author,
    command: rule.command,
    timeout: { seconds: rule.timeoutSeconds },
  };
};
