import { ConstraintError } from 'helpful-errors';

import type { RoleRegistry } from '@src/domain.objects';

import {
  type ForbiddenNpxRoleHookViolation,
  findRolesWithForbiddenNpxRoleHooks,
  getForbiddenNpxHint,
} from './findRolesWithForbiddenNpxRoleHooks';

/**
 * .what = builds treestruct block for a single violation
 * .why = consistent format per hook violation
 *
 * .note = always use ├─ since fix line comes after all violations
 */
const buildViolationBlock = (
  violation: ForbiddenNpxRoleHookViolation,
): string[] => {
  return [
    `   ├─ ${violation.roleSlug}`,
    `   │  ├─ hook: onBrain.${violation.hookType}[${violation.hookIndex}]`,
    `   │  ├─ command: ${violation.command}`,
    `   │  └─ hint: use '${getForbiddenNpxHint(violation.command)}'`,
  ];
};

/**
 * .what = validates that no hooks use forbidden npx patterns
 * .why = fail fast at repo introspect to prevent latency footgun
 *
 * .note = throws ConstraintError with treestruct if violations found
 */
export const assertRegistryRoleHooksNoNpx = (input: {
  registry: RoleRegistry;
}): void => {
  const { registry } = input;

  // find all hooks with forbidden npx patterns
  const violations = findRolesWithForbiddenNpxRoleHooks({ registry });

  // return early if all hooks are valid
  if (violations.length === 0) return;

  // build treestruct error message
  const violationBlocks = violations.flatMap((v) => buildViolationBlock(v));

  // .note = the message carries NO glyph. `asCliErrorFrame` prepends one from the error's
  //   class, so a glyph here renders twice (`✋ ConstraintError: ✋ hooks with…`).
  const message = [
    'hooks with forbidden npx patterns',
    '   │',
    '   ├─ these hooks use npx which adds 500ms-2s latency per invocation:',
    '   │',
    ...violationBlocks,
    '   │',
    "   └─ fix: replace 'npx rhachet' with './node_modules/.bin/rhachet' or 'rhachet' (global)",
  ].join('\n');

  throw new ConstraintError(message, {
    violations,
  });
};
