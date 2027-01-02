import type { MechSockEventAtTrigg } from '@src/domain.objects/mech/MechSockEventRecord';

/**
 * .what = what the last invocation of an event wrote, by the command that prints it; none where it had none
 * .why = whoever is to cure it reads what it said
 */
export const asMechSockPrintedNodes = (input: {
  at: MechSockEventAtTrigg;
}): string[] =>
  input.at.invocation === null
    ? []
    : [
        `what its last one printed = rhx roles mech ledger --invocation ${input.at.invocation}`,
      ];
