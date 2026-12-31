import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleCloneTranscriptLine } from '@src/.test/assets/genSampleCloneTranscriptLine';
import { genSampleHookDispatchRule } from '@src/.test/assets/genSampleHookDispatchRule';
import { asHookDispatchManifestText } from '@src/domain.operations/brains/dispatch/asHookDispatchManifestText';

import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { getAllCloneExchangeIntakeRecords } from './getAllCloneExchangeIntakeRecords';
import { getAllCloneExchangeIntakeSayTexts } from './getAllCloneExchangeIntakeSayTexts';
import { getOneCloneExchangeIntakeCursor } from './getOneCloneExchangeIntakeCursor';
import { setCloneExchangeIntakeSayText } from './setCloneExchangeIntakeSayText';
import { setCloneExchangeIntakeStop } from './setCloneExchangeIntakeStop';

/**
 * .what = one fixture consumer per kind of consumer the wish names
 * .why = core proves the capability with a consumer of each kind; the roles that ship the real ones live
 *   in other repos. each fixture notes its own run, and appends the records it was handed that its kind
 *   would act on
 */
const onText = (pattern: string) => `grep -E '"text":"[^"]*${pattern}'`;
const KINDS = [
  { slug: 'inbox', filter: 'cat', texts: ['please check the inbox for mail'] },
  { slug: 'seeds', filter: onText('wish:'), texts: ['wish: ship on friday'] },
  {
    slug: 'corrections',
    filter: onText('no, '),
    texts: ['no, use the other glyph'],
  },
  { slug: 'fire-cue', filter: onText('fire'), texts: ['fire the cron now'] },
  {
    slug: 'auth-code',
    filter: onText('[0-9]{6}'),
    texts: ['my code is 482913'],
  },
] as const;

const genConsumerCommand = (input: { slug: string; filter: string }) =>
  `echo run >> "$RHACHET_INTAKE_DIR/runs.${input.slug}"; ${input.filter} >> "$RHACHET_INTAKE_DIR/out.${input.slug}" || true`;

const genManifestText = (input: {
  consumers: { slug: string; command: string; timeoutSeconds: number }[];
}) =>
  asHookDispatchManifestText({
    rules: input.consumers.flatMap((consumer) => [
      genSampleHookDispatchRule({
        event: 'Stop',
        matcher: `intake:${consumer.slug}`,
        timeoutSeconds: consumer.timeoutSeconds,
        author: 'repo=demo/role=fixture',
        command: consumer.command,
      }),
    ]),
  });

const genScene = (input: {
  slug: string;
  consumers: { slug: string; command: string; timeoutSeconds: number }[];
}) => {
  const repoPath = genTempDir({ slug: input.slug });
  const cloneDir = join(repoPath, 'clone');
  const intakeDir = join(cloneDir, '.intake');
  const manifestPath = join(repoPath, 'hooks.dispatch.manifest');
  mkdirSync(join(cloneDir, 'history'), { recursive: true });
  writeFileSync(manifestPath, genManifestText({ consumers: input.consumers }));
  const pathOfTranscript = (name: string) =>
    join(cloneDir, 'history', `${name}.jsonl`);
  return {
    repoPath,
    cloneDir,
    intakeDir,
    stop: () =>
      setCloneExchangeIntakeStop({ repoPath, cloneDir, manifestPath }),
    say: (text: string, name = 't1') =>
      appendFileSync(
        pathOfTranscript(name),
        `${genSampleCloneTranscriptLine({ kind: 'human', text })}\n`,
      ),
    append: (line: string, name = 't1') =>
      appendFileSync(pathOfTranscript(name), `${line}\n`),
    read: (file: string) =>
      existsSync(join(intakeDir, file))
        ? readFileSync(join(intakeDir, file), 'utf8')
        : '',
    runs: (slug: string) =>
      (existsSync(join(intakeDir, `runs.${slug}`))
        ? readFileSync(join(intakeDir, `runs.${slug}`), 'utf8')
        : ''
      )
        .split('\n')
        .filter(Boolean).length,
  };
};

describe('setCloneExchangeIntakeStop', () => {
  given('[case1] a clone with one consumer of each kind', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-kinds',
        consumers: KINDS.flatMap((kind) => [
          {
            slug: kind.slug,
            command: genConsumerCommand(kind),
            timeoutSeconds: 10,
          },
        ]),
      }),
    );

    when(
      '[t0] the human typed one turn of each kind, among non-human lines',
      () => {
        then('every consumer is handed its turn, once', async () => {
          scene.say('a turn for nobody');
          KINDS.forEach((kind) =>
            kind.texts.forEach((text) => scene.say(text)),
          );
          scene.append(genSampleCloneTranscriptLine({ kind: 'assistant' }));
          scene.append(genSampleCloneTranscriptLine({ kind: 'tool-result' }));
          scene.append(genSampleCloneTranscriptLine({ kind: 'reminder' }));
          scene.append(genSampleCloneTranscriptLine({ kind: 'meta' }));

          const { lines } = await scene.stop();
          expect(lines).toEqual([]);

          // the intake keeps the human turns, and only those
          const records = getAllCloneExchangeIntakeRecords({
            intakeDir: scene.intakeDir,
          });
          expect(records.flatMap((record) => [record.text])).toEqual([
            'a turn for nobody',
            ...KINDS.flatMap((kind) => kind.texts),
          ]);

          // each consumer acted on the turns its kind reads
          KINDS.forEach((kind) =>
            kind.texts.forEach((text) =>
              expect(scene.read(`out.${kind.slug}`)).toContain(text),
            ),
          );
          expect(
            scene.read('out.inbox').split('\n').filter(Boolean),
          ).toHaveLength(records.length);

          // each cursor moved through the last turn
          KINDS.forEach((kind) =>
            expect(
              getOneCloneExchangeIntakeCursor({
                intakeDir: scene.intakeDir,
                consumer: kind.slug,
              }).through,
            ).toEqual(records[records.length - 1]!.id),
          );
          expect(existsSync(join(scene.intakeDir, '.behind'))).toEqual(false);

          // the intake keeps the human's words private: the dir and each file it wrote
          const modeOf = (input: { path: string }): number =>
            statSync(input.path).mode & 0o777;
          expect(modeOf({ path: scene.intakeDir })).toEqual(0o700);
          const filesPrivate = readdirSync(scene.intakeDir).filter(
            (name) =>
              name.endsWith('.jsonl') ||
              name.startsWith('offset.') ||
              name.startsWith('cursor.'),
          );
          expect(filesPrivate.length).toBeGreaterThan(0);
          filesPrivate.forEach((name) =>
            expect(modeOf({ path: join(scene.intakeDir, name) })).toEqual(
              0o600,
            ),
          );
        });
      },
    );

    when('[t1] a stop comes with no new byte', () => {
      then('no consumer runs again', async () => {
        const { lines } = await scene.stop();
        expect(lines).toEqual([]);
        KINDS.forEach((kind) => expect(scene.runs(kind.slug)).toEqual(1));
      });
    });

    when('[t2] the human types one more turn', () => {
      then('each consumer is handed that one turn only', async () => {
        scene.say('fire the second cron');
        await scene.stop();
        expect(scene.runs('inbox')).toEqual(2);
        expect(
          scene.read('out.inbox').split('\n').filter(Boolean),
        ).toHaveLength(
          getAllCloneExchangeIntakeRecords({ intakeDir: scene.intakeDir })
            .length,
        );
        expect(scene.read('out.fire-cue')).toContain('fire the second cron');
      });
    });
  });

  given('[case2] a consumer that fails, then recovers', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-fail',
        consumers: [
          {
            slug: 'inbox',
            command:
              'echo run >> "$RHACHET_INTAKE_DIR/runs.inbox"; cat >> "$RHACHET_INTAKE_DIR/out.inbox"; test -e "$RHACHET_INTAKE_DIR/fail" && echo "✋ ConstraintError: the inbox is closed" >&2; test ! -e "$RHACHET_INTAKE_DIR/fail"',
            timeoutSeconds: 10,
          },
        ],
      }),
    );

    when('[t0] it exits 1 after a human turn', () => {
      then('the stop is told, and the cursor stays', async () => {
        mkdirSync(scene.intakeDir, { recursive: true });
        writeFileSync(join(scene.intakeDir, 'fail'), '');
        scene.say('first turn');
        const { lines } = await scene.stop();
        expect(lines.join('\n')).toContain('intake:inbox exited 1');
        expect(lines.join('\n')).toContain('1 handed, 0 absorbed');
        expect(lines.join('\n')).toContain(
          '✋ ConstraintError: the inbox is closed',
        );
        expect(lines.join('\n')).toMatchSnapshot();
        expect(
          getOneCloneExchangeIntakeCursor({
            intakeDir: scene.intakeDir,
            consumer: 'inbox',
          }).through,
        ).toEqual(null);
        expect(existsSync(join(scene.intakeDir, '.behind'))).toEqual(true);
      });
    });

    when('[t1] the next stop comes, with no new byte', () => {
      then(
        'the same record is handed again, and it exits 1 again',
        async () => {
          const { lines } = await scene.stop();
          expect(lines.join('\n')).toContain('intake:inbox exited 1');
          expect(scene.runs('inbox')).toEqual(2);
          expect(
            scene.read('out.inbox').split('\n').filter(Boolean),
          ).toHaveLength(2);
        },
      );
    });

    when('[t2] the consumer recovers', () => {
      then('it absorbs the record, and the behind marker clears', async () => {
        const { rmSync } = await import('node:fs');
        rmSync(join(scene.intakeDir, 'fail'));
        const { lines } = await scene.stop();
        expect(lines).toEqual([]);
        expect(
          getOneCloneExchangeIntakeCursor({
            intakeDir: scene.intakeDir,
            consumer: 'inbox',
          }).through,
        ).not.toEqual(null);
        expect(existsSync(join(scene.intakeDir, '.behind'))).toEqual(false);
      });
    });
  });

  given('[case3] a consumer that outlives its timeout', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-timeout',
        consumers: [{ slug: 'slow', command: 'sleep 5', timeoutSeconds: 1 }],
      }),
    );

    when('[t0] a human turn lands', () => {
      then('the stop is told it timed out, and the cursor stays', async () => {
        scene.say('a turn for a slow consumer');
        const { lines } = await scene.stop();
        expect(lines.join('\n')).toContain('intake:slow timed out after 1s');
        expect(lines.join('\n')).toContain('raise `timeout`');
        expect(lines.join('\n')).toContain('sent TERM, then KILL');
        expect(lines.join('\n')).toMatchSnapshot();
        expect(
          getOneCloneExchangeIntakeCursor({
            intakeDir: scene.intakeDir,
            consumer: 'slow',
          }).through,
        ).toEqual(null);
      });
    });
  });

  given('[case3b] a consumer that ignores TERM and leaves a child', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-stubborn',
        consumers: [
          {
            slug: 'stubborn',
            command: 'trap "" TERM; (trap "" TERM; sleep 30) & sleep 30; wait',
            timeoutSeconds: 1,
          },
        ],
      }),
    );

    when('[t0] a human turn lands', () => {
      then('the stop ends soon after KILL, never at the sleep', async () => {
        scene.say('a turn for a stubborn consumer');
        const startedAt = Date.now();
        const { lines } = await scene.stop();
        expect(Date.now() - startedAt).toBeLessThan(10_000);
        expect(lines.join('\n')).toContain(
          'intake:stubborn timed out after 1s',
        );
      });
    });
  });

  given('[case3c] a consumer that exits 2', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-exit2',
        consumers: [
          {
            slug: 'strict',
            command: 'cat >/dev/null; exit 2',
            timeoutSeconds: 10,
          },
        ],
      }),
    );

    when('[t0] a human turn lands', () => {
      then(
        'the stop is told a consumer never blocks, and where the block belongs',
        async () => {
          scene.say('a turn for a strict consumer');
          const { lines } = await scene.stop();
          expect(lines.join('\n')).toContain('intake:strict exited 2');
          expect(lines.join('\n')).toContain('a consumer never blocks a stop');
          expect(lines.join('\n')).toContain('onStop rule');
          expect(lines.join('\n')).toMatchSnapshot();
        },
      );
    });
  });

  given('[case3d] a peer stop of the clone owns the intake lock', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-peer',
        consumers: [
          {
            slug: 'inbox',
            command: genConsumerCommand({ slug: 'inbox', filter: 'cat' }),
            timeoutSeconds: 10,
          },
        ],
      }),
    );

    when('[t0] a second stop comes while the first still runs', () => {
      then(
        'it skips with one line, and the next stop reads the turn',
        async () => {
          scene.say('a turn while a peer owns the intake');
          const { withRepoMutex } = await import(
            '@src/infra/lock/withRepoMutex'
          );
          let release: () => void = () => {};
          const gate = new Promise<void>((done) => {
            release = done;
          });
          const peer = withRepoMutex(
            { repoPath: scene.repoPath, path: scene.intakeDir, waitMs: 0 },
            () => gate,
          );
          const skipped = await scene.stop();
          release();
          await peer;
          expect(skipped.lines.join('\n')).toContain('intake capture skipped');
          expect(skipped.lines.join('\n')).toMatchSnapshot();
          expect(scene.read('out.inbox')).toEqual('');

          // the next stop, with the peer gone, hands the turn
          const next = await scene.stop();
          expect(next.lines).toEqual([]);
          expect(scene.read('out.inbox')).toContain(
            'a turn while a peer owns the intake',
          );
        },
      );
    });
  });

  given(
    '[case4] a say the clone received, and a human turn of other words',
    () => {
      const scene = useBeforeAll(async () =>
        genScene({
          slug: 'intake-say',
          consumers: [
            {
              slug: 'inbox',
              command: genConsumerCommand({ slug: 'inbox', filter: 'cat' }),
              timeoutSeconds: 10,
            },
          ],
        }),
      );

      when(
        '[t0] the transcript carries the said turn and the typed turn',
        () => {
          then(
            'the said turn stays out, and the ledger text is consumed',
            async () => {
              mkdirSync(scene.intakeDir, { recursive: true });
              setCloneExchangeIntakeSayText({
                intakeDir: scene.intakeDir,
                text: 'from a peer: rebase now',
              });
              scene.say('from a peer: rebase now');
              scene.say('typed by the human');
              await scene.stop();

              expect(
                getAllCloneExchangeIntakeRecords({
                  intakeDir: scene.intakeDir,
                }).flatMap((record) => [record.text]),
              ).toEqual(['typed by the human']);
              expect(
                getAllCloneExchangeIntakeSayTexts({
                  intakeDir: scene.intakeDir,
                }),
              ).toEqual([]);
            },
          );
        },
      );
    },
  );

  given('[case5] a session that ended with no stop', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-orphan',
        consumers: [
          {
            slug: 'inbox',
            command: genConsumerCommand({ slug: 'inbox', filter: 'cat' }),
            timeoutSeconds: 10,
          },
        ],
      }),
    );

    when(
      '[t0] a second transcript of the clone gains a turn that no stop saw',
      () => {
        then('the next stop keeps the turn of each transcript', async () => {
          scene.say('from the session that stops', 'live');
          scene.say('from the session that was closed', 'closed');
          await scene.stop();
          expect(
            getAllCloneExchangeIntakeRecords({
              intakeDir: scene.intakeDir,
            })
              .flatMap((record) => [record.text])
              .sort(),
          ).toEqual([
            'from the session that stops',
            'from the session that was closed',
          ]);
        });
      },
    );
  });

  given('[case5b] a consumer whose absorb faults', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-boundary',
        consumers: [
          {
            slug: 'first',
            command: 'cat >> "$RHACHET_INTAKE_DIR/out.first"',
            timeoutSeconds: 10,
          },
          {
            slug: 'second',
            command: 'cat >> "$RHACHET_INTAKE_DIR/out.second"',
            timeoutSeconds: 10,
          },
        ],
      }),
    );

    when(
      '[t0] the first consumer exits 0 but its cursor cannot be read',
      () => {
        then(
          'the fault is that consumer outcome, and the second still runs',
          async () => {
            // a dir where the cursor file belongs makes the absorb throw
            mkdirSync(join(scene.intakeDir, 'cursor.first'), {
              recursive: true,
            });
            scene.say('a turn for both');
            const { lines } = await scene.stop();
            expect(lines.join('\n')).toContain('intake:first');
            expect(scene.read('out.second')).toContain('a turn for both');
            expect(
              getOneCloneExchangeIntakeCursor({
                intakeDir: scene.intakeDir,
                consumer: 'second',
              }).through,
            ).not.toEqual(null);
            expect(existsSync(join(scene.intakeDir, '.behind'))).toEqual(true);
            expect(lines.join('\n')).toMatchSnapshot();
          },
        );
      },
    );
  });

  given('[case5c] a human turn that sits past one read bound of bytes', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-bound',
        consumers: [
          {
            slug: 'inbox',
            command: 'cat >> "$RHACHET_INTAKE_DIR/out.inbox"',
            timeoutSeconds: 10,
          },
        ],
      }),
    );

    when('[t0] three big tool lines come before the turn', () => {
      then(
        'the first stop owes a read, and the next stop lands the turn',
        async () => {
          const big = JSON.stringify({
            type: 'assistant',
            message: {
              role: 'assistant',
              content: [{ type: 'text', text: 'x'.repeat(500_000) }],
            },
          });
          scene.append(big);
          scene.append(big);
          scene.append(big);
          scene.say('the turn behind the big lines');

          // the first stop reads one bound, so the turn is not yet kept, and the stop owes another read
          await scene.stop();
          expect(
            getAllCloneExchangeIntakeRecords({ intakeDir: scene.intakeDir }),
          ).toHaveLength(0);
          expect(existsSync(join(scene.intakeDir, '.behind'))).toEqual(true);

          // the next stop reads the rest, lands the turn, and clears the marker
          await scene.stop();
          expect(
            getAllCloneExchangeIntakeRecords({
              intakeDir: scene.intakeDir,
            }).flatMap((record) => [record.text]),
          ).toEqual(['the turn behind the big lines']);
          expect(scene.read('out.inbox')).toContain(
            'the turn behind the big lines',
          );
          expect(existsSync(join(scene.intakeDir, '.behind'))).toEqual(false);
        },
      );
    });
  });

  given('[case5d] a transcript that ends in a torn last line', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-torn',
        consumers: [],
      }),
    );

    when('[t0] the last line waits for a newline that never comes', () => {
      then(
        'the stop keeps the whole turns and owes no further read',
        async () => {
          scene.say('a whole turn');
          appendFileSync(
            join(scene.cloneDir, 'history', 't1.jsonl'),
            '{"type":"user","message":{"role":"user","content":"a torn',
          );
          await scene.stop();
          expect(
            getAllCloneExchangeIntakeRecords({
              intakeDir: scene.intakeDir,
            }).flatMap((record) => [record.text]),
          ).toEqual(['a whole turn']);
          expect(existsSync(join(scene.intakeDir, '.behind'))).toEqual(false);
        },
      );
    });
  });

  given('[case6] a transcript that shrank below its offset', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-shrink',
        consumers: [],
      }),
    );

    when('[t0] the brain-cli rewrote the transcript shorter', () => {
      then('the stop reseeds, and keeps its last human turn', async () => {
        scene.say(`an old turn ${'x'.repeat(300)}`);
        scene.say(`another old turn ${'y'.repeat(300)}`);
        await scene.stop();

        // shorter than the offset, and its human turn sits at a byte no old turn did
        writeFileSync(
          join(scene.cloneDir, 'history', 't1.jsonl'),
          `${genSampleCloneTranscriptLine({ kind: 'assistant' })}\n${genSampleCloneTranscriptLine({ kind: 'human', text: 'the rewrite' })}\n`,
        );
        const { lines } = await scene.stop();
        expect(lines.join('\n')).toContain('intake capture reseeded');
        expect(lines.join('\n')).toMatchSnapshot();
        expect(
          getAllCloneExchangeIntakeRecords({
            intakeDir: scene.intakeDir,
          }).flatMap((record) => [record.text]),
        ).toContain('the rewrite');
      });
    });
  });

  given('[case7] a stop whose capture faults', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-capture-fault',
        consumers: [
          {
            slug: 'inbox',
            command: genConsumerCommand({ slug: 'inbox', filter: 'cat' }),
            timeoutSeconds: 10,
          },
        ],
      }),
    );

    when('[t0] the capture cannot write its stamp', () => {
      then(
        'the stop says the capture faulted, and the consumers still ran',
        async () => {
          // a dir where the stamp file belongs makes the capture throw at its last write
          mkdirSync(join(scene.intakeDir, '.stamp'), { recursive: true });
          scene.say('a turn that the capture keeps before it faults');
          const { lines } = await scene.stop();
          expect(lines.join('\n')).toContain('intake capture faulted');
          // the temp dir differs per run, so the snapshot names it by a placeholder
          expect(
            lines.join('\n').split(scene.repoPath).join('<repo>'),
          ).toMatchSnapshot();
          expect(scene.runs('inbox')).toEqual(1);
          expect(existsSync(join(scene.intakeDir, '.behind'))).toEqual(true);
        },
      );
    });
  });

  given(
    '[case7b] a history link to a transcript the brain cli reclaimed',
    () => {
      const scene = useBeforeAll(async () =>
        genScene({
          slug: 'intake-broken-link',
          consumers: [],
        }),
      );

      when('[t0] a stop comes, and one other transcript has a turn', () => {
        then(
          'the broken link is skipped, silently, and the rest is read',
          async () => {
            symlinkSync(
              join(scene.cloneDir, 'gone.jsonl'),
              join(scene.cloneDir, 'history', 'reclaimed.jsonl'),
            );
            scene.say('a turn of the live transcript');
            const { lines } = await scene.stop();
            expect(lines).toEqual([]);
            expect(
              getAllCloneExchangeIntakeRecords({
                intakeDir: scene.intakeDir,
              }).flatMap((record) => [record.text]),
            ).toEqual(['a turn of the live transcript']);
            expect(existsSync(join(scene.intakeDir, '.behind'))).toEqual(false);
          },
        );
      });
    },
  );

  given('[case7c] a stop whose only new bytes are tool results', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'intake-tool-only',
        consumers: [
          {
            slug: 'inbox',
            command: genConsumerCommand({ slug: 'inbox', filter: 'cat' }),
            timeoutSeconds: 10,
          },
        ],
      }),
    );

    when('[t0] one human turn is kept, then only non-human lines land', () => {
      then(
        'the second stop gains no record and wakes no consumer',
        async () => {
          scene.say('the one human turn');
          await scene.stop();
          expect(scene.runs('inbox')).toEqual(1);

          scene.append(genSampleCloneTranscriptLine({ kind: 'assistant' }));
          scene.append(genSampleCloneTranscriptLine({ kind: 'tool-result' }));
          const { lines } = await scene.stop();
          expect(lines).toEqual([]);
          expect(
            getAllCloneExchangeIntakeRecords({ intakeDir: scene.intakeDir }),
          ).toHaveLength(1);
          expect(scene.runs('inbox')).toEqual(1);
        },
      );
    });
  });
});
