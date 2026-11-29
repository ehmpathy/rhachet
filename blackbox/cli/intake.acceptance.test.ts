import {
  appendFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

/**
 * .what = one transcript line, as claude appends a record
 */
const asLine = (input: {
  type: 'user' | 'assistant';
  at: string;
  content: unknown;
}): string =>
  `${JSON.stringify({ type: input.type, timestamp: input.at, message: { role: input.type, content: input.content } })}\n`;

/**
 * .what = a temp repo with one role that declares the mark its sends carry, and a transcript
 */
/**
 * .what = mask the bytes of an intake readout that move per run: the intake dir, entry ids, and
 *   iso stamps
 */
const asMasked = (text: string): string =>
  asSnapshotSafe(text)
    .replace(/intake = \S+/g, 'intake = <intake>')
    .replace(/\b[0-9A-Z]{16}\b/g, '<id>')
    .replace(/\b\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, '<iso>');

const genIntakeRepo = async () => {
  const repo = await genTestTempRepo({ fixture: 'minimal' });
  const roleDir = join(repo.path, '.agent', 'repo=.this', 'role=dispatch');
  mkdirSync(roleDir, { recursive: true });
  writeFileSync(
    join(roleDir, 'intake.yml'),
    ["drop: ['📞 text from']", "doubt: ['🦫 ']", ''].join('\n'),
  );
  const scratch = join(repo.path, '.scratch');
  mkdirSync(scratch, { recursive: true });
  const transcriptPath = join(scratch, 'session.jsonl');
  writeFileSync(
    transcriptPath,
    [
      asLine({
        type: 'user',
        at: '2026-11-29T06:00:00.000Z',
        content: 'skip the units for now, ship the rest first',
      }),
      asLine({
        type: 'assistant',
        at: '2026-11-29T06:00:01.000Z',
        content: 'on it',
      }),
      asLine({
        type: 'user',
        at: '2026-11-29T06:00:02.000Z',
        content: [{ type: 'tool_result', content: 'done' }],
      }),
      asLine({
        type: 'user',
        at: '2026-11-29T06:00:03.000Z',
        content: 'Stop hook feedback:\n🦉 where were we?',
      }),
      asLine({
        type: 'user',
        at: '2026-11-29T06:00:04.000Z',
        content: '📞 text from @:foreman: rebase now',
      }),
      asLine({
        type: 'user',
        at: '2026-11-29T06:00:05.000Z',
        content: '🦫 run the units suite again',
      }),
    ].join(''),
  );
  const intakeDir = join(scratch, 'intake');
  const env = {
    CLAUDE_PROJECT_DIR: repo.path,
    RHACHET_INTAKE_DIR: intakeDir,
  };
  const invoke = (args: string[]) =>
    invokeRhachetCliBinary({ args, cwd: repo.path, env });
  const capture = () =>
    invokeRhachetCliBinary({
      args: ['intake', 'capture'],
      cwd: repo.path,
      env,
      stdin: JSON.stringify({
        session_id: 's1',
        transcript_path: transcriptPath,
      }),
    });
  const readEntries = (): Array<Record<string, unknown>> =>
    readdirSync(intakeDir)
      .filter((name) => name.endsWith('.jsonl'))
      .flatMap((name) =>
        readFileSync(join(intakeDir, name), 'utf-8')
          .split('\n')
          .filter(Boolean),
      )
      .map((line) => JSON.parse(line));
  return { repo, transcriptPath, intakeDir, invoke, capture, readEntries };
};

describe('rhachet intake', () => {
  given(
    '[case1] a transcript with a human turn, mechanized sends, and a doubtful turn',
    () => {
      const scene = useBeforeAll(async () => genIntakeRepo());

      when('[t0] the turn stops: intake capture', () => {
        const result = useBeforeAll(async () => scene.capture());

        then('it keeps the human turn and the doubtful one, and drops each marked send', () => {
          expect(result.status).toEqual(0);
          expect(result.stdout).toContain('kept 1, doubtful 1, dropped 2');
          const entries = scene.readEntries();
          expect(entries.map((entry) => entry.text)).toEqual([
            'skip the units for now, ship the rest first',
            '🦫 run the units suite again',
          ]);
          expect(entries[0]?.origin).toBeUndefined();
          expect(entries[1]?.origin).toEqual('doubtful');
          expect(entries[0]?.transcript).toEqual(scene.transcriptPath);
          expect(typeof entries[0]?.byte).toEqual('number');
        });

        then('the capture renders as snapshotted, on stdout', () => {
          expect(asMasked(result.stdout)).toMatchSnapshot('stdout-capture-first');
        });
      });

      when('[t1] a second Stop, with no new bytes', () => {
        const result = useBeforeAll(async () => scene.capture());

        then('it appends no duplicate', () => {
          expect(result.status).toEqual(0);
          expect(result.stdout).toContain('kept 0, doubtful 0, dropped 0');
          expect(scene.readEntries()).toHaveLength(2);
        });

        then('the capture renders as snapshotted, on stdout', () => {
          expect(asMasked(result.stdout)).toMatchSnapshot('stdout-capture-second');
        });
      });

      when('[t2] a new human turn, then a Stop', () => {
        const result = useBeforeAll(async () => {
          appendFileSync(
            scene.transcriptPath,
            asLine({
              type: 'user',
              at: '2026-11-29T06:10:00.000Z',
              content: 'why does check-permissions still trip?',
            }),
          );
          return scene.capture();
        });

        then('only the new turn is kept', () => {
          expect(result.stdout).toContain('kept 1, doubtful 0, dropped 0');
          expect(scene.readEntries()).toHaveLength(3);
        });

        then('the capture renders as snapshotted, on stdout', () => {
          expect(asMasked(result.stdout)).toMatchSnapshot('stdout-capture-third');
        });
      });

      when('[t3] the journalist reads, then acks through the second entry', () => {
        const read = useBeforeAll(async () =>
          scene.invoke(['intake', 'read', '--consumer', 'journalist']),
        );
        const ack = useBeforeAll(async () => {
          const ids = scene.readEntries().map((entry) => String(entry.id));
          scene.invoke(['intake', 'ack', '--consumer', 'inbox', '--through', ids[0]!]);
          return scene.invoke([
            'intake',
            'ack',
            '--consumer',
            'journalist',
            '--through',
            ids[1]!,
          ]);
        });
        const readAfter = useBeforeAll(async () =>
          scene.invoke(['intake', 'read', '--consumer', 'journalist', '--output', 'json']),
        );
        const readInbox = useBeforeAll(async () =>
          scene.invoke(['intake', 'read', '--consumer', 'inbox', '--output', 'json']),
        );

        then('the read shows all three, the doubtful one tagged', () => {
          expect(read.status).toEqual(0);
          expect(read.stdout).toContain(
            '"skip the units for now, ship the rest first"',
          );
          expect(read.stdout).toContain('origin doubtful (no sender mark, kept)');
          expect(read.stdout).toContain('cursor = (none)');
        });

        then('the read renders as snapshotted, on stdout', () => {
          expect(asMasked(read.stdout)).toMatchSnapshot('stdout-read');
        });

        then('the ack moves the journalist cursor, and names the inbox cursor left alone', () => {
          expect(ack.status).toEqual(0);
          expect(ack.stdout).toContain('cursor moved');
          expect(ack.stdout).toMatch(/journalist = \(none\) → \S+ \(2 entries\)/);
          expect(ack.stdout).toContain('cursors untouched');
          expect(ack.stdout).toContain('└─ inbox');
        });

        then('the ack renders as snapshotted, on stdout', () => {
          expect(asMasked(ack.stdout)).toMatchSnapshot('stdout-ack');
        });

        then('the journalist reads one entry past its cursor; the inbox still reads two', () => {
          expect(JSON.parse(readAfter.stdout).entries).toHaveLength(1);
          expect(JSON.parse(readInbox.stdout).entries).toHaveLength(2);
        });

        then('the journalist json renders as snapshotted, on stdout', () => {
          expect(asMasked(readAfter.stdout)).toMatchSnapshot(
            'stdout-read-json-journalist',
          );
        });

        then('the inbox json renders as snapshotted, on stdout', () => {
          expect(asMasked(readInbox.stdout)).toMatchSnapshot(
            'stdout-read-json-inbox',
          );
        });
      });

      when('[t4] an ack through an id the intake has none of', () => {
        const result = useBeforeAll(async () =>
          scene.invoke([
            'intake',
            'ack',
            '--consumer',
            'journalist',
            '--through',
            '0000000000NOPE00',
          ]),
        );

        then('it is refused with exit 2, and no cursor moves', () => {
          expect(result.status).toEqual(2);
          expect(result.stderr).toContain(
            '✋ ConstraintError: the intake has no entry `0000000000NOPE00`, so no cursor moves',
          );
          expect(result.stderr).toContain(
            '[args] intake,ack,--consumer,journalist,--through,0000000000NOPE00',
          );
        });

        then('the refusal renders as snapshotted, on stderr', () => {
          expect(asMasked(result.stderr)).toMatchSnapshot('stderr-ack-unknown');
        });
      });

      when('[t5] intake get', () => {
        const result = useBeforeAll(async () => scene.invoke(['intake', 'get']));

        then('it names the size and each cursor with its unread count', () => {
          expect(result.status).toEqual(0);
          expect(result.stdout).toContain('3 entries (1 doubtful), 1 day files');
          expect(result.stdout).toMatch(/inbox = \S+ \(2 unread\)/);
          expect(result.stdout).toMatch(/journalist = \S+ \(1 unread\)/);
        });

        then('the readout renders as snapshotted, on stdout', () => {
          expect(
            asSnapshotSafe(result.stdout)
              .replace(/intake = \S+/, 'intake = <intake>')
              .replace(/= [0-9A-Z]{16} /g, '= <id> '),
          ).toMatchSnapshot('stdout-get');
        });
      });

      when('[t6] a read under a mistyped consumer name', () => {
        const result = useBeforeAll(async () =>
          scene.invoke(['intake', 'read', '--consumer', 'journalst']),
        );

        then('it says this is a first read, and names the known consumers', () => {
          expect(result.status).toEqual(0);
          expect(result.stdout).toContain(
            'cursor = (none) · a first read for journalst · known consumers = inbox, journalist',
          );
        });

        then('the read renders as snapshotted, on stdout', () => {
          expect(asMasked(result.stdout)).toMatchSnapshot('stdout-read-first');
        });
      });

      when('[t7] a read with --limit', () => {
        const limited = useBeforeAll(async () =>
          scene.invoke(['intake', 'read', '--consumer', 'inbox', '--limit', '1']),
        );
        const refused = useBeforeAll(async () =>
          scene.invoke(['intake', 'read', '--consumer', 'inbox', '--limit', '0']),
        );

        then('it shows the first entry past the cursor, and counts the rest', () => {
          expect(limited.status).toEqual(0);
          expect(limited.stdout).toContain('1 more past these');
        });

        then('the limited read renders as snapshotted, on stdout', () => {
          expect(asMasked(limited.stdout)).toMatchSnapshot('stdout-read-limit');
        });

        then('a limit that is no positive whole number is refused, exit 2', () => {
          expect(refused.status).toEqual(2);
          expect(refused.stderr).toContain('--limit must be a positive whole number');
        });
      });
    },
  );

  given('[case2] a Stop that names its caller with --when', () => {
    const scene = useBeforeAll(async () => genIntakeRepo());
    const captureWhen = (when: string) =>
      invokeRhachetCliBinary({
        args: ['intake', 'capture', '--when', when],
        cwd: scene.repo.path,
        env: {
          CLAUDE_PROJECT_DIR: scene.repo.path,
          RHACHET_INTAKE_DIR: scene.intakeDir,
        },
        stdin: JSON.stringify({
          session_id: 's1',
          transcript_path: scene.transcriptPath,
        }),
      });

    when('[t0] intake capture --when hook.onStop', () => {
      const result = useBeforeAll(async () => captureWhen('hook.onStop'));

      then('it captures as a hand run does, exit 0', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('kept 1, doubtful 1, dropped 2');
        expect(scene.readEntries()).toHaveLength(2);
      });

      then('the capture renders as snapshotted, on stdout', () => {
        expect(asMasked(result.stdout)).toMatchSnapshot(
          'stdout-capture-when-on-stop',
        );
      });
    });

    when('[t1] intake capture --when hook.onTool', () => {
      const result = useBeforeAll(async () => captureWhen('hook.onTool'));

      then('it is refused with exit 2, and echoes the args', () => {
        expect(result.status).toEqual(2);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toContain('✋ ConstraintError');
        expect(result.stderr).toContain('hook.onStop');
        expect(result.stderr).toContain(
          '[args] intake,capture,--when,hook.onTool',
        );
      });

      then('the refusal renders as snapshotted, on stderr', () => {
        expect(asMasked(result.stderr)).toMatchSnapshot(
          'stderr-capture-when-on-tool',
        );
      });

      then('no entry is added past the first capture', () => {
        expect(scene.readEntries()).toHaveLength(2);
      });
    });
  });
});
