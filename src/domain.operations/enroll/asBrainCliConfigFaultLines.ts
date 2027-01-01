import { asHookFaultFieldLines } from '@src/domain.operations/init/hooks/asHookFaultFieldLines';
import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

/**
 * .what = each role whose hooks could not be read → its lines for a human: its source, why, and the fix
 * .why = the role keeps the hooks it had and the brain boots, so this is the one word of what was left as it was (F235)
 */
export const asBrainCliConfigFaultLines = (input: {
  faults: { source: string; error: Error }[];
}): string[] =>
  input.faults.flatMap(({ source, error }) => [
    `✗ ${source}`,
    ...asTreeNodeLines({
      nodes: [asErrorClassText({ error }), ...asHookFaultFieldLines({ error })],
      indent: '   ',
    }),
  ]);
