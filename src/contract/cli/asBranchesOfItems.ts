/**
 * .what = the child branches of one section of a tree, under a trunk that goes on or ends
 */
export const asBranchesOfItems = (input: {
  items: string[];
  empty: string;
  isLastSection: boolean;
}): string[] => {
  const trunk = input.isLastSection ? '      ' : '   │  ';
  const items = input.items.length ? input.items : [input.empty];
  return items.map(
    (item, index) =>
      `${trunk}${index === items.length - 1 ? '└─' : '├─'} ${item}`,
  );
};
