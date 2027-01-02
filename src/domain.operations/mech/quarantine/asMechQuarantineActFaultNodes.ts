import type { TreeNode } from '@src/utils/asTreeNodeLines';

/**
 * .what = what went wrong beside a quarantine that was set or lifted; none where all went well
 * .why = the act itself is done by then, so each is told beside it, with what sees to it
 */
export const asMechQuarantineActFaultNodes = (input: {
  /** a keeper's box that systemd did not shut, or open, for now */
  faults: string[];

  /** a sock of one that was lifted, that no one answered at */
  unheard: { trigg: string; tree: string }[];

  /** why the ledger's disk would not take the record of it */
  lost: string | null;
}): TreeNode[] => [
  ...(input.faults.length > 0
    ? [
        {
          text: "👉 a keeper's box is not as it is to be yet, and its next call sees to it",
          below: input.faults,
        },
      ]
    : []),
  ...input.unheard.flatMap(({ trigg, tree }) => [
    `👉 no one answered at ${trigg} of ${tree}, so what waits there runs with its next event · rhx init binds it anew`,
  ]),
  ...(input.lost
    ? [`👉 not on record, since the disk said ${input.lost}`]
    : []),
];
