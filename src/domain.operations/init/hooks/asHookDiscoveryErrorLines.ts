import { asErrorClassText } from '@src/utils/asErrorClassText';

type HookDiscoveryFault = {
  repoSlug: string;
  roleSlug: string;
  phase: string;
  error: unknown;
};

/**
 * .what = the hook discovery faults as one tree: a qualified tally, then one branch per role,
 *         its phase as a leaf and its fault beneath
 * .why = the tally is ours to repair, so it reads `💥 MalfunctionError:`
 *        (`rule.require.qualified-error-headers`); the phase (load vs use) names the layer that
 *        faulted, and the fault names its own class. a label never runs into its detail on a
 *        colon (`rule.forbid.colons-in-stdout`), and a multi-line fault (node's `Require stack:`)
 *        nests under its branch, never at column 0
 */
export const asHookDiscoveryErrorLines = (input: {
  errors: HookDiscoveryFault[];
}): string[] => {
  const count = input.errors.length;
  const header = `💥 MalfunctionError: ${count} hook discovery ${count === 1 ? 'error' : 'errors'}`;
  const branches = input.errors.flatMap((fault, index) =>
    asFaultBranchLines({ fault, isLast: index === count - 1 }),
  );
  return [header, ...branches];
};

/**
 * .what = one role's fault as a branch: the role, then its phase leaf and its fault leaf
 */
const asFaultBranchLines = (input: {
  fault: HookDiscoveryFault;
  isLast: boolean;
}): string[] => {
  const glyph = input.isLast ? '└─' : '├─';
  const trunk = input.isLast ? '      ' : '   │  ';
  const [faultHead, ...faultRest] = asErrorClassText({
    error: input.fault.error,
  }).split('\n');
  return [
    `   ${glyph} ${input.fault.repoSlug}/${input.fault.roleSlug}`,
    `${trunk}├─ phase = ${input.fault.phase}`,
    `${trunk}└─ ${faultHead}`,
    ...faultRest.map((line) => `${trunk}   ${line}`),
  ];
};
