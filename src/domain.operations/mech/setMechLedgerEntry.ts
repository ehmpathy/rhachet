import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * .what = append one run to the run ledger, as the dispatcher appends a hook's run
 * .why = a unit runs outside the dispatcher; its run must reach the same ledger the trip and the
 *   `roles mech` verbs read, in the same shape, or it is never seen
 *
 * .note = an intrinsic append: the ledger is the record of every run, so a second call is a
 *   second run, never a duplicate to converge on
 * .note = the day file is `<ledger dir>/<UTC day>.jsonl`; one `appendFileSync`, one line
 * .note = the repo fallback dir (`.agent/.mech/ledger`) gets a `.gitignore` of `*`, as the
 *   dispatcher writes it, so it stays untracked
 */
export const setMechLedgerEntry = (input: {
  ledgerDir: string;
  entry: {
    mech: string;
    atS: number;
    event: string;
    exit: number;
    cpu: number;
    wall: number;
    load1: number;
    cut: 'timeout' | null;
  };
}): void => {
  const { entry } = input;
  const day = new Date(entry.atS * 1000).toISOString().slice(0, 10);
  mkdirSync(input.ledgerDir, { recursive: true });

  // the fallback dir stays untracked
  const isFallback = input.ledgerDir.endsWith(
    join('.agent', '.mech', 'ledger'),
  );
  const gitignorePath = join(dirname(input.ledgerDir), '.gitignore');
  if (isFallback && !existsSync(gitignorePath))
    writeFileSync(
      gitignorePath,
      '# .what = the run ledger of a clone with no actor dir: local data, never source\n*\n',
    );

  // the entry, one line
  appendFileSync(
    join(input.ledgerDir, `${day}.jsonl`),
    `${JSON.stringify({
      mech: entry.mech.slice(0, 160),
      at: entry.atS,
      event: entry.event,
      exit: entry.exit,
      cpu: entry.cpu,
      wall: entry.wall,
      delegated: 0,
      struck: 0,
      load1: entry.load1,
      ...(entry.cut !== null && { cut: entry.cut }),
    })}\n`,
  );
};
