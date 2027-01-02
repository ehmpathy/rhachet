import { ConstraintError } from 'helpful-errors';

import type { RoleBootSpec } from '@src/domain.objects/RoleBootSpec';

import { asRoleSubjectsUndeclared } from './asRoleSubjectsUndeclared';

/**
 * .what = where a focus came from, since each needs a fix of its own
 *
 * .note = `typed`: a human just typed it on enroll or init — a typo; pick a declared subject
 * .note = `recorded`: an actor or the repo recorded it before a role upgrade dropped the
 *         subject (U1) — a re-enroll mints a new actor and clears naught while the old
 *         actor's clones live, so the fix ends those clones or re-points the repo record
 * .note = `replayed`: recorded too, and `prepare:rhachet` names a focus of that role (U6) — the next install
 *         records it right back, so the fix has to rewrite that line, and only `--prep` does
 */
type RoleFocusFrom = 'typed' | 'recorded' | 'replayed';

/**
 * .what = refuses a focus the role does not declare
 * .why = a focus that names no declared subject would boot no subject at all, at exit 0. the
 *        refusal names the role, the focus and the subjects the role does declare, so the fix
 *        is one copy away (`rule.require.errors-name-the-fix`)
 *
 * .note = a role with no subjects (no boot.yml, a simple-mode one, or one with only `always:`)
 *         has no subject to focus
 * .note = `subjects: null` is the whole role, which every spec admits
 * .note = pure — the spec is read by the caller
 */
export const assertRoleFocusDeclared = (input: {
  slugRole: string;
  subjects: string[] | null;
  config: RoleBootSpec | null;
  focusFrom: RoleFocusFrom;
}): void => {
  const { slugRole, subjects, config, focusFrom } = input;

  // the whole role needs no check
  if (subjects === null || subjects.length === 0) return;

  // a role with no subjects cannot be focused; an `always:`-only spec parses as subject mode
  if (
    !config ||
    config.mode !== 'subject' ||
    Object.keys(config.subjects).length === 0
  )
    throw new ConstraintError(
      `role '${slugRole}' declares no subjects, so it cannot be focused`,
      {
        role: slugRole,
        focus: subjects,
        mode: config?.mode ?? 'none',
        hint:
          focusFrom === 'typed'
            ? `name '${slugRole}' whole, with no ::<subject>`
            : asHintForDroppedFocus({ slugRole, declared: [], focusFrom }),
      },
    );

  // every focused subject must be declared
  const declared = Object.keys(config.subjects);
  const undeclared = asRoleSubjectsUndeclared({ subjects, config });
  if (undeclared.length > 0)
    throw new ConstraintError(
      `role '${slugRole}' declares no subject '${undeclared.join(', ')}'`,
      {
        role: slugRole,
        focus: undeclared,
        declared,
        hint:
          focusFrom === 'typed'
            ? `focus one of: ${asFocusTokens({ slugRole, declared })}`
            : asHintForDroppedFocus({ slugRole, declared, focusFrom }),
      },
    );
};

/**
 * .what = the declared subjects of a role, as the focus tokens a caller can type
 */
const asFocusTokens = (input: {
  slugRole: string;
  declared: string[];
}): string =>
  input.declared
    .flatMap((subject) => [`${input.slugRole}::${subject}`])
    .join(', ');

/**
 * .what = the fix for a focus a role upgrade dropped after it was recorded (U1), or replayed (U6)
 * .why = the actor that has it stays live while its clones do, so a re-enroll alone clears
 *        naught; the fixes that work are to end those clones, or re-point the repo's record
 * .note = one command, as it is to be typed: where the replay names the role it has `--prep` in it, and
 *        where it does not, no word of it
 */
const asHintForDroppedFocus = (input: {
  slugRole: string;
  declared: string[];
  focusFrom: 'recorded' | 'replayed';
}): string => {
  const target =
    input.declared.length > 0
      ? `${input.slugRole}::<one of ${input.declared.join(', ')}>`
      : input.slugRole;
  const fixOfRepo =
    input.focusFrom === 'replayed'
      ? `for the repo's record (a bare enroll inherits it), and for \`prepare:rhachet\`, which would record it again at the next install, run \`rhx init --prep --roles +${target}\``
      : `for the repo's record (a bare enroll inherits it), run \`rhx init --roles +${target}\``;
  return `the focus was recorded before the role dropped it. ${fixOfRepo}; for an actor that has it, end its live clones so the sweep skips it, then enroll at ${target}`;
};
