import type { CliSaid } from './genTestRepoOfMechs';

/**
 * .what = whether that stop was refused, in either of the two forms claude reads
 * .why = the suites of the mech hooks share it
 */
export const isRefused = (said: CliSaid): boolean =>
  said.exit === 2 || said.stdout.includes('"decision":"block"');
