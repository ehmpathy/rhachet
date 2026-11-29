import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

/**
 * .what = a consumer name: lowercase words, the name of its cursor file
 */
const asConsumerOfFlag = (input: { raw: string }): string => {
  if (/^[a-z0-9][a-z0-9._-]*$/.test(input.raw)) return input.raw;
  return ConstraintError.throw(
    '--consumer must be lowercase letters, digits, `.`, `_`, or `-`',
    {
      consumer: input.raw,
      hint: 'name the role that reads, e.g. `--consumer journalist`',
    },
  );
};

/**
 * .what = the output form of `--output`, tree or json
 */
const asOutputOfFlag = (input: {
  raw: string | undefined;
}): 'tree' | 'json' => {
  if (input.raw === undefined || input.raw === 'tree') return 'tree';
  if (input.raw === 'json') return 'json';
  return ConstraintError.throw('--output must be one of tree, json', {
    output: input.raw,
    hint: 'pass `--output json` for the contract a caller reads, or drop it',
  });
};

/**
 * .what = the intake dir of the clone that runs now
 */
const getOneIntakeDirOfEnv = async (): Promise<string> => {
  const { getOneIntakeDirOfRepo } = await import(
    '@src/domain.operations/intake/getOneIntakeDirOfRepo'
  );
  return getOneIntakeDirOfRepo({
    repoPath: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
    configDir: process.env.CLAUDE_CONFIG_DIR ?? null,
    intakeDirOverride: process.env.RHACHET_INTAKE_DIR ?? null,
  });
};

/**
 * .what = the first line of a turn, cut to a width a tree line can carry
 */
const asTextOneLine = (input: { text: string }): string => {
  const first = input.text.split('\n')[0] ?? '';
  const isCut = first.length > 96 || input.text.includes('\n');
  return `"${first.slice(0, 96)}${isCut ? '…' : ''}"`;
};

/**
 * .what = the `transcript_path` of a Stop payload, or null where stdin has none
 */
const getOneTranscriptOfStdin = async (): Promise<string | null> => {
  if (process.stdin.isTTY) return null;
  const { readFileSync } = await import('node:fs');
  const text = readFileSync(0, 'utf-8');
  if (!text.trim()) return null;
  const payload: unknown = (() => {
    try {
      return JSON.parse(text);
    } catch (error) {
      if (error instanceof SyntaxError) return null;
      throw error;
    }
  })();
  return typeof payload === 'object' &&
    payload !== null &&
    'transcript_path' in payload &&
    typeof payload.transcript_path === 'string'
    ? payload.transcript_path
    : null;
};

/**
 * .what = the `intake capture` arm: the Stop's one read of the transcript
 * .why = a role that consumes the human's words wires this as its Stop hook; many roles may wire
 *   it, since a second capture of one Stop reads no byte
 *
 * .note = the transcript comes from `--transcript`, else the Stop payload on stdin
 *   (`transcript_path`)
 * .note = it never exits 2: a Stop hook that exits 2 blocks the stop, and a capture must never
 *   cost the human a turn
 */
const invokeIntakeCapture = async (input: {
  transcript: string | null;
}): Promise<void> => {
  const [{ getAllIntakeMarksOfRepo }, { genIntakeCapture }] = await Promise.all(
    [
      import('@src/domain.operations/intake/getAllIntakeMarksOfRepo'),
      import('@src/domain.operations/intake/genIntakeCapture'),
    ],
  );
  const transcript = input.transcript ?? (await getOneTranscriptOfStdin());
  if (transcript === null) {
    [
      '💬 intake capture',
      '   └─ no transcript named (no `transcript_path` on stdin, no --transcript); naught read',
    ].forEach((line) => console.log(line));
    return;
  }
  const repoPath = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const outcome = genIntakeCapture({
    transcriptPath: transcript,
    intakeDir: await getOneIntakeDirOfEnv(),
    marks: getAllIntakeMarksOfRepo({ repoPath }),
    nowMs: Date.now(),
  });
  [
    '💬 intake capture',
    outcome.isLocked
      ? '   └─ another capture of this transcript is live; the next Stop catches up'
      : `   └─ kept ${outcome.kept}, doubtful ${outcome.doubtful}, dropped ${outcome.dropped}`,
  ].forEach((line) => console.log(line));
};

/**
 * .what = the `intake read` arm: every entry past one consumer's cursor
 * .why = a consumer reads what the human said since it last acked, and only that; the read moves
 *   no cursor, so a consumer that crashes mid-read reads the same entries again
 */
const invokeIntakeRead = async (input: {
  consumer: string;
  output: 'tree' | 'json';
}): Promise<void> => {
  const [{ getAllIntakeEntries }, { getAllIntakeCursors }] = await Promise.all([
    import('@src/domain.operations/intake/getAllIntakeEntries'),
    import('@src/domain.operations/intake/getAllIntakeCursors'),
  ]);
  const intakeDir = await getOneIntakeDirOfEnv();
  const through =
    getAllIntakeCursors({ intakeDir }).find(
      (one) => one.consumer === input.consumer,
    )?.through ?? null;
  const entries = getAllIntakeEntries({ intakeDir }).entries.filter(
    (entry) => through === null || entry.id > through,
  );
  if (input.output === 'json') {
    console.log(
      JSON.stringify({ consumer: input.consumer, through, entries }, null, 2),
    );
    return;
  }
  const last = entries[entries.length - 1] ?? null;
  [
    `💬 intake read --consumer ${input.consumer}`,
    ...(entries.length
      ? entries.map(
          (entry) =>
            `   ├─ ${entry.at} · ${entry.id} · ${asTextOneLine({ text: entry.text })}${entry.origin === 'doubtful' ? ' · origin doubtful (no sender mark, kept)' : ''}`,
        )
      : ['   ├─ (no entry past the cursor)']),
    `   └─ cursor = ${through ?? '(none)'}`,
    ...(last
      ? [
          `      └─ ack with rhx intake ack --consumer ${input.consumer} --through ${last.id}`,
        ]
      : []),
  ].forEach((line) => console.log(line));
};

/**
 * .what = the `intake ack` arm: move one consumer's cursor through an id
 * .why = the only way a cursor moves; it reports the move, and names every cursor left alone
 *
 * .note = an id the intake has no entry of is refused, exit 2; an id at or behind the cursor
 *   moves naught, since a cursor never goes back
 */
const invokeIntakeAck = async (input: {
  consumer: string;
  through: string;
}): Promise<void> => {
  const [
    { getAllIntakeEntries },
    { getAllIntakeCursors },
    { setIntakeCursor },
  ] = await Promise.all([
    import('@src/domain.operations/intake/getAllIntakeEntries'),
    import('@src/domain.operations/intake/getAllIntakeCursors'),
    import('@src/domain.operations/intake/setIntakeCursor'),
  ]);
  const intakeDir = await getOneIntakeDirOfEnv();
  const header = `💬 intake ack --consumer ${input.consumer} --through ${input.through}`;
  const { entries } = getAllIntakeEntries({ intakeDir });
  if (!entries.some((entry) => entry.id === input.through)) {
    console.error(
      [
        `✋ ConstraintError: the intake has no entry \`${input.through}\`, so no cursor moves`,
        `   └─ fix: ack an id that \`rhx intake read --consumer ${input.consumer}\` shows`,
      ].join('\n'),
    );
    process.exitCode = 2;
    return;
  }
  const cursors = getAllIntakeCursors({ intakeDir });
  const from =
    cursors.find((one) => one.consumer === input.consumer)?.through ?? null;
  const others = cursors
    .filter((one) => one.consumer !== input.consumer)
    .map((one) => one.consumer);
  const othersLines = [
    '   └─ cursors untouched',
    `      └─ ${others.length ? others.join(', ') : '(none)'}`,
  ];
  if (from !== null && input.through <= from) {
    [
      header,
      '   ├─ cursor unmoved',
      `   │  └─ ${input.consumer} = ${from} (already through ${input.through}; a cursor never goes back)`,
      ...othersLines,
    ].forEach((line) => console.log(line));
    return;
  }
  const count = entries.filter(
    (entry) => (from === null || entry.id > from) && entry.id <= input.through,
  ).length;
  setIntakeCursor({
    intakeDir,
    consumer: input.consumer,
    through: input.through,
  });
  [
    header,
    '   ├─ cursor moved',
    `   │  └─ ${input.consumer} = ${from ?? '(none)'} → ${input.through} (${count} ${count === 1 ? 'entry' : 'entries'})`,
    ...othersLines,
  ].forEach((line) => console.log(line));
};

/**
 * .what = the `intake get` arm: the intake's size, and how far behind each consumer is
 */
const invokeIntakeGet = async (input: {
  output: 'tree' | 'json';
}): Promise<void> => {
  const [{ getAllIntakeEntries }, { getAllIntakeCursors }] = await Promise.all([
    import('@src/domain.operations/intake/getAllIntakeEntries'),
    import('@src/domain.operations/intake/getAllIntakeCursors'),
  ]);
  const intakeDir = await getOneIntakeDirOfEnv();
  const { entries, files } = getAllIntakeEntries({ intakeDir });
  const cursors = getAllIntakeCursors({ intakeDir }).map((one) => ({
    ...one,
    unread: entries.filter(
      (entry) => one.through === null || entry.id > one.through,
    ).length,
  }));
  const doubtful = entries.filter(
    (entry) => entry.origin === 'doubtful',
  ).length;
  if (input.output === 'json') {
    console.log(
      JSON.stringify(
        {
          intakeDir,
          entries: entries.length,
          doubtful,
          dayFiles: files.length,
          cursors,
        },
        null,
        2,
      ),
    );
    return;
  }
  [
    '💬 intake get',
    `   ├─ intake = ${intakeDir}`,
    `   ├─ ${entries.length} entries (${doubtful} doubtful), ${files.length} day files`,
    '   └─ cursors',
    ...(cursors.length
      ? cursors.map(
          (one, index) =>
            `      ${index === cursors.length - 1 ? '└─' : '├─'} ${one.consumer} = ${one.through ?? '(none)'} (${one.unread} unread)`,
        )
      : ['      └─ (none yet; a consumer gets one at its first ack)']),
  ].forEach((line) => console.log(line));
};

/**
 * .what = adds the `intake` command: one intake of the human's words per clone (#857)
 * .why = every role that needs what the human typed reads it once, from its own cursor, through
 *   one filter of the mechanized sends
 */
export const invokeIntake = ({ program }: { program: Command }): void => {
  const intakeCommand = program
    .command('intake')
    .description(
      "one intake of the human's words per clone: captured at Stop, read by each consumer from its own cursor",
    );

  intakeCommand
    .command('capture')
    .description(
      'read the transcript past its offset and keep each human turn once (a Stop hook calls this)',
    )
    .option(
      '--transcript <path>',
      'the transcript to read (default: `transcript_path` of the Stop payload on stdin)',
    )
    .action(async (opts: { transcript?: string }) => {
      await invokeIntakeCapture({ transcript: opts.transcript ?? null });
    });

  intakeCommand
    .command('read')
    .description("every entry past one consumer's cursor; moves no cursor")
    .requiredOption(
      '--consumer <name>',
      'the consumer whose cursor to read from',
    )
    .option('--output <form>', 'tree or json (default: tree)')
    .action(async (opts: { consumer: string; output?: string }) => {
      await invokeIntakeRead({
        consumer: asConsumerOfFlag({ raw: opts.consumer }),
        output: asOutputOfFlag({ raw: opts.output }),
      });
    });

  intakeCommand
    .command('ack')
    .description(
      "move one consumer's cursor through an id; no other cursor moves",
    )
    .requiredOption('--consumer <name>', 'the consumer whose cursor to move')
    .requiredOption('--through <id>', 'the last id the consumer has read')
    .action(async (opts: { consumer: string; through: string }) => {
      await invokeIntakeAck({
        consumer: asConsumerOfFlag({ raw: opts.consumer }),
        through: opts.through,
      });
    });

  intakeCommand
    .command('get')
    .description('the size of the intake, and how far behind each consumer is')
    .option('--output <form>', 'tree or json (default: tree)')
    .action(async (opts: { output?: string }) => {
      await invokeIntakeGet({ output: asOutputOfFlag({ raw: opts.output }) });
    });
};
