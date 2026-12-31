import { asErrorClassText } from '@src/utils/asErrorClassText';
import { getOneTreeElbow } from '@src/utils/getOneTreeElbow';

/**
 * .what = the tree of roles whose hooks could not be read: a header, then one branch per role
 *   with its phase and its fault. where some had their hooks left alone, two last branches say
 *   which, and name the cure
 * .why = a package that won't load costs its reader no guard, and the reader has to be told so:
 *   without it, the fault reads as if its hooks were gone
 *
 * .note = the phase names the layer that faulted, so the reader looks there
 * .note = the class rides each branch, read off its own error; the header is ours to repair, so it
 *   reads as a malfunction (`rule.require.qualified-error-headers`)
 */
export const asHookDiscoveryFaultLines = (input: {
  faults: Array<{
    repoSlug: string;
    roleSlug: string;
    phase: 'load' | 'use' | 'find';
    error: Error;
  }>;
  spared: Array<{ repoSlug: string; roleSlug: string }>;
}): string[] => {
  // .note = deliberate mutation: one local list, grown in the order it prints
  const branches: string[] = [];
  for (const fault of input.faults)
    branches.push(
      `✗ ${fault.repoSlug}/${fault.roleSlug} [${fault.phase}]: ${asErrorClassText({ error: fault.error })}`,
    );
  if (input.spared.length > 0) {
    const slugs = Array.from(
      input.spared,
      (one) => `${one.repoSlug}/${one.roleSlug}`,
    );
    branches.push(
      `hooks left as they were = ${slugs.join(', ')}`,
      `fix = rhx upgrade --roles ${slugs.join(' ')}`,
    );
  }

  const header = `💥 MalfunctionError: ${input.faults.length} hook discovery ${input.faults.length === 1 ? 'error' : 'errors'}`;
  const lines = branches.flatMap(
    (branch, index) =>
      `   ${getOneTreeElbow({ index, length: branches.length })} ${branch}`,
  );
  return [header, ...lines];
};
