/**
 * .what = a report, with the line of where its ledger starts told the same, whether it is there or not
 * .why = a report says the ledger goes back to one day alone only where its span reaches before that day, and
 *   that is so of an hour's span for the first hour of a utc day alone. so a snapshot of it is by the hour it
 *   was taken, unless that line is one placeholder in each
 *
 * .note = the placeholder takes the place of the line, or of its lack: it is never the line dropped
 */
export const asMechLedgerReachMasked = (text: string): string =>
  text.replace(
    /^( {3}├─ span = .*\n)(?: {3}├─ the ledger goes back to <day> alone.*\n)?/gm,
    '$1   ├─ <where the ledger starts, told where the span reaches past it>\n',
  );
