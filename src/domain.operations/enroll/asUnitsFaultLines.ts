import { asHookFaultFieldLines } from '@src/domain.operations/init/hooks/asHookFaultFieldLines';
import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

/**
 * .what = a fault that met the crons and socks of a clone on their way into step → the lines that tell it whole
 * .why = it costs an enroll naught (`[i020]`), and the one cure is an init, which does the same work and says where it breaks
 */
export const asUnitsFaultLines = (input: { error: unknown }): string[] => [
  "💥 MalfunctionError: the crons and socks of this clone's roles could not be put in step",
  ...asTreeNodeLines({
    nodes: [
      asErrorClassText({ error: input.error }),
      ...(input.error instanceof Error
        ? asHookFaultFieldLines({ error: input.error })
        : []),
      'solve = rhx init, which does the same work, and says where it breaks',
    ],
    indent: '   ',
  }),
];
