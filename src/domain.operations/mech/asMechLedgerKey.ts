/**
 * .what = the key of a priced rule: `<repo>.<role>.<line>`, from its author `repo=<repo>/role=<role>`
 * .why = the dispatcher writes each ledger entry and reads each quarantine marker under this key
 *   (`bin/hooks.dispatch.sh`); a verb that reads either must cast the same way, or every line reads
 *   `no data` and no marker is found
 *
 * .note = a char outside `[A-Za-z0-9._:=-]` reads `_`, as the dispatcher makes it safe for json and
 *   a file name
 */
export const asMechLedgerKey = (input: {
  author: string;
  lineName: string;
}): string =>
  `${input.author
    .replace(/^repo=/, '')
    .split('/role=')
    .join('.')
    .split('/')
    .join('.')}.${input.lineName}`.replace(/[^A-Za-z0-9._:=-]/g, '_');
