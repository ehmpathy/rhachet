import { genTempDir, given, then, when } from 'test-fns';

import { getUntilSo } from '@src/.test/infra/getUntilSo';

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmodSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllJournalLines } from './getAllJournalLines';

describe('getAllJournalLines', () => {
  const identifier = `rhachet-test-${randomBytes(4).toString('hex')}`;

  given('[case1] a journal with some lines of one identifier', () => {
    when('[t0] it has none yet', () => {
      then('there is none, and that is no refusal', () => {
        expect(getAllJournalLines({ identifier, most: 5 })).toEqual({
          kind: 'lines',
          lines: [],
        });
      });
    });

    when('[t1] three are written', () => {
      then('they are read in order, the newest ones alone', async () => {
        spawnSync('systemd-cat', ['--identifier', identifier], {
          input: 'paddle\npop up\nride\n',
        });
        const ask = (most: number) => getAllJournalLines({ identifier, most });
        await getUntilSo(() => {
          const asked = ask(5);
          return asked.kind === 'lines' && asked.lines.length === 3;
        });
        expect(ask(5)).toEqual({
          kind: 'lines',
          lines: ['paddle', 'pop up', 'ride'],
        });
        expect(ask(2)).toEqual({ kind: 'lines', lines: ['pop up', 'ride'] });
      });
    });
  });

  given('[case2] a journal that can not be asked', () => {
    // in a process of its own, as jest gives a child the `PATH` that jest itself began with
    const askWith = (input: { path: string }): unknown => {
      const program = [
        `const { getAllJournalLines } = require(${JSON.stringify(join(__dirname, 'getAllJournalLines'))});`,
        `const asked = getAllJournalLines(${JSON.stringify({ identifier, most: 5 })});`,
        `process.stdout.write(JSON.stringify(asked));`,
      ].join('\n');
      const child = spawnSync(
        process.execPath,
        ['-r', 'tsx/cjs', '-e', program],
        { env: { ...process.env, PATH: input.path } },
      );
      return JSON.parse(child.stdout.toString('utf8'));
    };

    when('[t0] the box has none', () => {
      then('it is said so', () => {
        const path = genTempDir({ slug: 'no-journal' });
        expect(askWith({ path })).toEqual({
          kind: 'refused',
          cause: 'this box has no journal',
        });
      });
    });

    when('[t1] it answers with a fault', () => {
      then('the fault is told in its own words', () => {
        const dir = genTempDir({ slug: 'sick-journal' });
        const program = join(dir, 'journalctl');
        writeFileSync(program, '#!/bin/sh\necho "wiped out" >&2\nexit 1\n');
        chmodSync(program, 0o755);
        expect(askWith({ path: dir })).toEqual({
          kind: 'refused',
          cause: 'the journal said wiped out',
        });
      });
    });
  });
});
