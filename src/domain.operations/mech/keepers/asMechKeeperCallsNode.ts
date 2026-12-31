/**
 * .what = the node, beside a keeper's box, for what is called from inside that box
 * .why = a skill that a keeper calls is on its own budget, never on the box's. and it ends with the box
 */
export const asMechKeeperCallsNode = (input: { node: string }): string =>
  `${input.node}.calls`;
