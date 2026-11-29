import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { now } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

const SEP = '\x1f';

/**
 * .what = the head line of a compiled record, as `init --hooks` writes it
 * .note = a literal, so this suite reads the contract and never the source
 */
const MECH_RECORD_HEAD =
  '# rhachet hooks.dispatch.mech · compiled from mech.yml at init --hooks; the dispatcher reads this file, never the yaml';

/**
 * .what = a compiled record of three priced lines of one role
 */
const RECORD_TEXT = [
  MECH_RECORD_HEAD,
  `#@source${SEP}.agent/repo=ehmpathy/role=mechanic/mech.yml`,
  ['repo=ehmpathy/role=mechanic', 'bash fast.sh', 'guard.fast', '^Bash', '', '1', '44', '85', 'mech.yml'].join(SEP),
  ['repo=ehmpathy/role=mechanic', 'bash slow.sh', 'check-permissions', '', '', '1', '20', '30', 'mech.yml'].join(SEP),
  ['repo=ehmpathy/role=mechanic', 'bash stop.sh', 'onstop', '', '', '0', '10', '20', 'mech.yml'].join(SEP),
  '',
].join('\n');

/**
 * .what = one ledger entry line, as the dispatcher appends it
 */
const asEntryLine = (input: {
  mech: string;
  at: number;
  cpu: number;
  wall: number;
  extra?: string;
}): string =>
  `{"mech":"${input.mech}","at":${input.at},"event":"PreToolUse","exit":0,"cpu":${input.cpu},"wall":${input.wall},"delegated":0,"struck":0,"load1":1.5${input.extra ?? ''}}`;

/**
 * .what = a temp repo with the record beside a plain `.claude` manifest path, and an optional
 *   ledger day file at the repo fallback dir (`.agent/.mech/ledger`)
 */
const genMechRepo = async (input: { entries: string[] | null }) => {
  const repo = await genTestTempRepo({ fixture: 'minimal' });
  mkdirSync(join(repo.path, '.claude'), { recursive: true });
  writeFileSync(
    join(repo.path, '.claude', 'hooks.dispatch.mech'),
    RECORD_TEXT,
  );
  if (input.entries) {
    const ledgerDir = join(repo.path, '.agent', '.mech', 'ledger');
    mkdirSync(ledgerDir, { recursive: true });
    const day = now().slice(0, 10);
    writeFileSync(
      join(ledgerDir, `${day}.jsonl`),
      `${input.entries.join('\n')}\n`,
    );
  }
  return repo;
};

const ENV = { RHACHET_MECH_LEDGER_DIR: undefined };

describe('rhachet roles mech ledger', () => {
  given('[case1] a seat whose ledger has runs for two of its three lines', () => {
    const repo = useBeforeAll(async () => {
      const at = Math.floor(Date.now() / 1000) - 60;
      return genMechRepo({
        entries: [
          asEntryLine({ mech: 'repo=ehmpathy.role=mechanic.guard.fast', at, cpu: 6, wall: 9 }),
          asEntryLine({ mech: 'repo=ehmpathy.role=mechanic.guard.fast', at, cpu: 14, wall: 9 }),
          asEntryLine({ mech: 'repo=ehmpathy.role=mechanic.guard.fast', at, cpu: 0, wall: 0, extra: ',"skipped":1' }),
          asEntryLine({ mech: 'repo=ehmpathy.role=mechanic.check-permissions', at, cpu: 607, wall: 1043 }),
          asEntryLine({ mech: 'repo=ehmpathy.role=mechanic.check-permissions', at, cpu: 880, wall: 1043 }),
          '{"mech":"torn',
        ],
      });
    });

    when('[t0] roles mech ledger', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'ledger'],
          cwd: repo.path,
          env: ENV,
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('a line within its bounds reads `within`, one past them reads `over (clean cpu)`', () => {
        expect(result.stdout).toMatch(/guard\.fast\s+2\s.*\swithin/);
        expect(result.stdout).toMatch(/check-permissions\s+2\s.*\sover \(clean cpu\)/);
      });

      then('a line with no entry reads `no data`, never a zero cost', () => {
        expect(result.stdout).toMatch(/onstop\s+0\s.*\sno data/);
      });

      then('the summary counts each verdict and names the unread line', () => {
        expect(result.stdout).toContain(
          'hooks = 3 · within = 1 · over = 1 · no data = 1 · thin deleg = 0',
        );
        expect(result.stdout).toContain('run ledger, 1 day file, 1d, 1 lines unread');
      });

      then('the readout renders as snapshotted — on STDOUT', () => {
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot('stdout-ledger');
      });
    });

    when('[t1] roles mech ledger --output json', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'ledger', '--output', 'json'],
          cwd: repo.path,
          env: ENV,
        }),
      );

      then('the same figures arrive as one json object', () => {
        expect(result.status).toEqual(0);
        const parsed = JSON.parse(result.stdout) as {
          files: string[];
          linesUnread: number;
          grades: Array<{ line: { key: string }; runs: number; verdict: string }>;
        };
        expect(parsed.files).toHaveLength(1);
        expect(parsed.linesUnread).toEqual(1);
        expect(
          parsed.grades.map((grade) => [grade.line.key, grade.runs, grade.verdict]),
        ).toEqual([
          ['repo=ehmpathy.role=mechanic.guard.fast', 2, 'within'],
          ['repo=ehmpathy.role=mechanic.check-permissions', 2, 'over (clean cpu)'],
          ['repo=ehmpathy.role=mechanic.onstop', 0, 'no data'],
        ]);
      });
    });
  });

  given('[case2] a fresh seat with no ledger yet', () => {
    const repo = useBeforeAll(async () => genMechRepo({ entries: null }));

    when('[t0] roles mech ledger', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'ledger'],
          cwd: repo.path,
          env: ENV,
        }),
      );

      then('each line reads `no data`, and the source names zero day files', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain(
          'hooks = 3 · within = 0 · over = 0 · no data = 3 · thin deleg = 0',
        );
        expect(result.stdout).toContain('run ledger, 0 day files, 1d');
      });
    });
  });

  given('[case3] a --days value that is no whole number', () => {
    const repo = useBeforeAll(async () => genMechRepo({ entries: null }));

    when('[t0] roles mech ledger --days two', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['roles', 'mech', 'ledger', '--days', 'two'],
          cwd: repo.path,
          env: ENV,
          logOnError: false,
        }),
      );

      then('it refuses with exit 2 and names the fix', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('--days must be a positive whole number');
        expect(result.stderr).toContain('--days 3');
      });
    });
  });
});
