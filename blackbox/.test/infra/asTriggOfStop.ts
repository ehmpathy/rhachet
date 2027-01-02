/**
 * .what = the lines of a trigg of a stop, that runs one skill
 * .why = the suites of the mech hooks share it
 */
export const asTriggOfStop = (skill: string): string[] => [
  '    - source: hook://brain.onStop',
  '      filter: null',
  `      invoke: rhx ${skill}`,
];
