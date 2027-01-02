import type { RoleFocusChange } from './asRoleFocusChanges';

/**
 * .what = the receipt block that names each focus change and each `always` shed
 * .why = a `+role::subject` delta narrows, moves, or widens by what was held (F6), and a
 *        subject may shed `always`. both change what the clone boots, so neither is silent
 *
 * .note = naught renders where no focus was touched, so an unfocused enroll prints as it did;
 *         a focus re-typed as held renders as `unchanged` (E2), so a no-op reads as one
 * .note = a role whose boot spec the render refused boots refs-only, so its focus is recorded
 *         but not yet in effect; its leaf says so, and never reads as applied (`rolesAwaitRepair`)
 * .note = a role the render leaves out of the boot, as one whose focus it declares no more, has no focus
 *         in effect at all; its leaf says that (`rolesLeftOut`)
 * .note = pure transformer — no i/o, deterministic
 */
export const asRoleFocusReceiptLines = (input: {
  changes: RoleFocusChange[];
  alwaysShed: string[];
  rolesAwaitRepair: string[];
  rolesLeftOut: string[];
}): string[] => {
  const leaves = [
    ...input.changes.flatMap((change) => {
      const leaf = asRoleFocusChangeLeaf(change);
      if (input.rolesLeftOut.includes(change.role))
        return [
          `${leaf}, and not in effect, since boot.md leaves the role out`,
        ];
      if (input.rolesAwaitRepair.includes(change.role))
        return [`${leaf}, which takes effect once its boot.yml is repaired`];
      return [leaf];
    }),
    ...input.alwaysShed.map(
      (role) =>
        `${role} sheds its always block, as its focus declares — its always briefs and skills do not boot`,
    ),
  ];
  // no focus touched → no block, so an unfocused call prints as it did
  if (leaves.length === 0) return [];

  return [
    '🧢 focus',
    ...leaves.map(
      (leaf, index) =>
        `   ${index === leaves.length - 1 ? '└─' : '├─'} ${leaf}`,
    ),
  ];
};

/**
 * .what = one change as a leaf — the role, the verb, and the focus it lands on
 */
const asRoleFocusChangeLeaf = (change: RoleFocusChange): string => {
  const asFocus = (subjects: string[] | null): string =>
    subjects === null ? 'the whole role' : `::${subjects.join(',')}`;
  if (change.kind === 'given')
    return `${change.role} focused at ${asFocus(change.to)}`;
  if (change.kind === 'narrow')
    return `${change.role} narrowed to ${asFocus(change.to)}`;
  if (change.kind === 'widen')
    return `${change.role} widened to ${asFocus(change.to)}`;
  if (change.kind === 'held')
    return `${change.role} held at ${asFocus(change.to)}, from the repo's record (rhx init --roles +${change.role} widens it)`;
  if (change.kind === 'unchanged')
    return `${change.role} unchanged at ${asFocus(change.to)}`;
  return `${change.role} moved from ${asFocus(change.from)} to ${asFocus(change.to)}`;
};
