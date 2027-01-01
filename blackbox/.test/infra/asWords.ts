import type { CliSaid } from './genTestRepoOfMechs';

/**
 * .what = what an event said, on either stream
 * .why = the suites of the mech hooks share it
 */
export const asWords = (said: CliSaid): string =>
  `${said.stdout}${said.stderr}`;
