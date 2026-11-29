/**
 * .what = the ledger key of a priced rule: its author with `/` cast to `.`, then its line name
 * .why = the dispatcher writes each entry under this key (`bin/hooks.dispatch.sh`); a verb that
 *   reads the ledger must cast the same way, or every line reads `no data`
 *
 * .note = a char outside `[A-Za-z0-9._:=-]` reads `_`, as the dispatcher makes it safe for json
 */
export const asMechLedgerKey = (input: {
  author: string;
  lineName: string;
}): string =>
  `${input.author.split('/').join('.')}.${input.lineName}`.replace(
    /[^A-Za-z0-9._:=-]/g,
    '_',
  );
