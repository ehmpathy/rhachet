/**
 * .what = the lines of a trigg of every tool, that runs one skill before it
 * .why = the suites of the mech hooks share it
 */
export const asTriggOfEachTool = (invoke: string): string[] => [
  '    - source: hook://brain.onTool',
  "      filter: { what: '.*', when: before }",
  `      invoke: ${invoke}`,
];
