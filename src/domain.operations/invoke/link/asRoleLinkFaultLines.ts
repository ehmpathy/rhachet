import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asHookFaultFieldLines } from '@src/domain.operations/init/hooks/asHookFaultFieldLines';
import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

/**
 * .what = each role that would not link, or whose own init commands failed → its lines for a human
 * .why = the init goes on without it, so this is the one word of what is left as it was, and why (F230)
 */
export const asRoleLinkFaultLines = (input: {
  faults: { ref: RoleLinkRef; step: 'link' | 'inits'; error: unknown }[];
}): string[] =>
  input.faults.flatMap(({ ref, step, error }) => [
    step === 'link'
      ? `✗ ${ref.repo}/${ref.role} would not link, so it has the links it had`
      : `✗ ${ref.repo}/${ref.role} is linked, and one of its init commands failed`,
    ...asTreeNodeLines({
      nodes: [
        asErrorClassText({ error }),
        ...(error instanceof Error ? asHookFaultFieldLines({ error }) : []),
      ],
      indent: '   ',
    }),
  ]);
