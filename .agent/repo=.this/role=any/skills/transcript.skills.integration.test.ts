import { spawnSync } from 'child_process';
import { chmodSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';
import { given, then, useThen, when } from 'test-fns';

/**
 * .what = the help, refusal, and verdict paths of transcript.resume.probe, snapped
 * .why = the probe is how a human proves a compressed transcript still resumes (#937). a typo
 *   or an absent value must refuse with exit 2; an absent login must refuse and name the fix;
 *   each verdict must render as the decision yield cites it
 *
 * .note = a stub claude stands in for the real one, passed by --claude, so no turn spends
 *   tokens. the real run is a byhand step whose report the behavior yield records
 * .note = an integration test: it spawns bash and writes the filesystem
 */

/** this file sits at `.agent/repo=.this/role=any/skills/`, so four hops reach the repo root */
const REPO_ROOT = join(__dirname, '..', '..', '..', '..');
const SKILLS_DIR = __dirname;
/** unique per run, so a second run of this suite cannot remove the first one's fixtures */
const FIXTURE_ROOT = join(REPO_ROOT, `.temp/transcript.skills.test.${process.pid}`);

/**
 * .what = a stub claude: one `-p` turn per call, against $CLAUDE_CONFIG_DIR
 * .why = it behaves as the read of claude-code 2.1.358 says: a turn writes
 *   `projects/<slug>/<session>.jsonl`; `--resume <id>` reads only that `.jsonl`, else refuses
 *   with `No conversation found`; `--continue` resumes the newest `.jsonl`, else opens a new one
 * .note = READS_ZST=yes makes a stub that also reads a `.jsonl.zst`, so the ✗ verdict is snapped
 * .note = NO_RESULT=yes crashes with no result json; NO_TRANSCRIPT=yes replies but writes no
 *   transcript. each drives one named malfunction
 * .note = RESUME_FAULT, CONTINUE_FAULT, RAW_RESUME_FAULT each make one turn fail for a cause
 *   other than the one under test, so a fault there reads as inconclusive, never as a verdict
 * .note = RAW_RESUME_OTHER_SESSION=yes answers the post-inflate resume for a fresh session id, so
 *   the session-id witness disagrees with the reply text
 * .note = ESCAPE=yes also copies the trial transcript into an actor dir of the cwd's repo, so the
 *   bound check is shown to bite. it runs only from a throwaway repo under .temp, never this one
 * .note = NOT_LOGGED_IN=apikey gives a second login refusal phrase, past the `/login` one
 * .note = LONG_REPLY=yes puts the marker past column 80 of the raw resume's reply, so the
 *   recall check is shown to read the whole reply, not the 80-column display cut
 *
 * .mock = the claude brain-cli, as a stub passed by --claude
 * .why = a real turn spends tokens and needs a login; ci has neither, and the verdict logic is
 *   what this suite grades
 * .real = `rhx transcript.resume.probe`, run by hand on claude 2.1.358 and 2.1.330; its reports
 *   are recorded in `.behavior/v2026_12_26.fix-old-transcripts-compressed/5.1.execution.from_vision.yield.md`
 */
const STUB_CLAUDE_BODY = `#!/usr/bin/env bash
set -euo pipefail
PROMPT="" RESUME="" CONTINUE=""
while [[ $# -gt 0 ]]; do
  case $1 in
    -p) PROMPT="$2"; shift 2 ;;
    --resume) RESUME="$2"; shift 2 ;;
    --continue) CONTINUE="yes"; shift ;;
    *) shift ;;
  esac
done
if [[ "\${NOT_LOGGED_IN:-}" == "yes" ]]; then
  echo "Not logged in · Please run /login" >&2
  exit 1
fi
if [[ "\${NOT_LOGGED_IN:-}" == "apikey" ]]; then
  echo "Invalid API key · Fix external API key" >&2
  exit 1
fi
if [[ "\${NO_RESULT:-}" == "yes" ]]; then
  echo "unexpected crash in the renderer" >&2
  exit 3
fi
if [[ "\${NO_TRANSCRIPT:-}" == "yes" ]]; then
  printf '{"type":"result","session_id":"%s","result":"OK"}\\n' "$(cat /proc/sys/kernel/random/uuid)"
  exit 0
fi
DIR="$CLAUDE_CONFIG_DIR/projects/stub"
mkdir -p "$DIR"
reply() { printf '{"type":"result","session_id":"%s","result":"%s"}\\n' "$1" "$2"; }
marker_in() { grep -oE 'BARNACLE-[0-9]+' | head -n 1 || true; }
if [[ -n "$RESUME" ]]; then
  if [[ -f "$DIR/$RESUME.jsonl" && "\${RAW_RESUME_FAULT:-}" == "yes" ]]; then
    echo "API Error: 529 overloaded" >&2
    exit 1
  fi
  if [[ -f "$DIR/$RESUME.jsonl" && "\${RAW_RESUME_OTHER_SESSION:-}" == "yes" ]]; then
    reply "$(cat /proc/sys/kernel/random/uuid)" "$(marker_in <"$DIR/$RESUME.jsonl")"
    exit 0
  fi
  if [[ -f "$DIR/$RESUME.jsonl" ]]; then
    PREFIX=""
    [[ "\${LONG_REPLY:-}" == "yes" ]] && PREFIX="As best I recall it, the marker word you gave me at the very start of this session was "
    reply "$RESUME" "$PREFIX$(marker_in <"$DIR/$RESUME.jsonl")"
    exit 0
  fi
  if [[ "\${READS_ZST:-}" == "yes" && -f "$DIR/$RESUME.jsonl.zst" ]]; then
    reply "$RESUME" "$(zstd -dc "$DIR/$RESUME.jsonl.zst" | marker_in)"
    exit 0
  fi
  if [[ "\${RESUME_FAULT:-}" == "yes" ]]; then
    echo "API Error: 529 overloaded" >&2
    exit 1
  fi
  echo "No conversation found with session ID: $RESUME" >&2
  exit 1
fi
SESSION="$(cat /proc/sys/kernel/random/uuid)"
if [[ "$CONTINUE" == "yes" && "\${CONTINUE_FAULT:-}" == "yes" ]]; then
  echo "API Error: 529 overloaded" >&2
  exit 1
fi
if [[ "$CONTINUE" == "yes" ]]; then
  LATEST="$(ls -t "$DIR"/*.jsonl 2>/dev/null | head -n 1 || true)"
  if [[ -n "$LATEST" ]]; then
    reply "$(basename "$LATEST" .jsonl)" "$(marker_in <"$LATEST")"
    exit 0
  fi
  printf '{"prompt":"%s"}\\n' "$PROMPT" >"$DIR/$SESSION.jsonl"
  reply "$SESSION" "NONE"
  exit 0
fi
printf '{"prompt":"%s","version":"9.9.9"}\\n' "$PROMPT" >"$DIR/$SESSION.jsonl"
if [[ "\${ESCAPE:-}" == "yes" ]]; then
  ESCAPE_DIR="$(git rev-parse --show-toplevel)/.agent/.actors/actor.via.repo=ambient/brain/.claude/projects/stub"
  mkdir -p "$ESCAPE_DIR"
  cp "$DIR/$SESSION.jsonl" "$ESCAPE_DIR/$SESSION.jsonl"
fi
reply "$SESSION" "OK"
`;

/**
 * .what = the progress lines the probe prints on stdout, one per turn, as each turn starts
 * .why = a fault after a turn ran still owes those lines on stdout, since rhx streams stdout and
 *   shows a skill's stderr only on a nonzero exit
 */
const TURN_LINES_FIRST = ['🧮 turn 1 of 4 · t1.open'];
const TURN_LINES_ALL = [
  ...TURN_LINES_FIRST,
  '🧮 turn 2 of 4 · t2a.resume.zst',
  '🧮 turn 3 of 4 · t2b.continue.zst',
  '🧮 turn 4 of 4 · t3.resume.raw',
];

/**
 * .what = run the probe with args, from the repo root, with each volatile value masked
 * .returns the masked result, and the proof dir it made, so the test can remove it
 */
const runProbe = (input: {
  args: string[];
  env?: Record<string, string>;
  cwd?: string;
}): { status: number | null; stdout: string; stderr: string; proofDir: string | null } => {
  const result = spawnSync(
    'bash',
    [join(SKILLS_DIR, 'transcript.resume.probe.sh'), ...input.args],
    { cwd: input.cwd ?? REPO_ROOT, encoding: 'utf-8', env: { ...process.env, ...input.env } },
  );
  const proofRel = /\.temp\/transcript\.resume\.probe\/\d{8}T\d{6}Z\.\d+/.exec(
    `${result.stdout}${result.stderr}`,
  );
  const mask = (text: string): string =>
    text
      .split(REPO_ROOT)
      .join('<repo>')
      .replace(/transcript\.skills\.test\.\d+/g, 'transcript.skills.test')
      .replace(/\/\d{8}T\d{6}Z\.\d+/g, '/<run>')
      .replace(/BARNACLE-\d+/g, 'BARNACLE-<pid>')
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, '<session>')
      .replace(/raw = \d+ bytes · zst = \d+ bytes/g, 'raw = <n> bytes · zst = <n> bytes');
  return {
    status: result.status,
    stdout: mask(result.stdout),
    stderr: mask(result.stderr),
    proofDir: proofRel ? join(REPO_ROOT, proofRel[0]) : null,
  };
};

describe('transcript.resume.probe', () => {
  const STUB = join(FIXTURE_ROOT, 'claude');
  const NOT_EXEC = join(FIXTURE_ROOT, 'claude.noexec');
  /** a throwaway git repo, so the bound case writes a fake actor dir there, never in this repo */
  const FIXTURE_REPO = join(FIXTURE_ROOT, 'repo');
  const proofDirs: string[] = [];

  beforeAll(() => {
    mkdirSync(FIXTURE_ROOT, { recursive: true });
    writeFileSync(STUB, STUB_CLAUDE_BODY);
    chmodSync(STUB, 0o755);
    writeFileSync(NOT_EXEC, '# not executable\n');
    mkdirSync(FIXTURE_REPO, { recursive: true });
    const init = spawnSync('git', ['init', '-q', FIXTURE_REPO], { encoding: 'utf-8' });
    if (init.status !== 0) throw new Error(`git init of the fixture repo failed: ${init.stderr}`);
  });

  afterAll(() => {
    for (const dir of proofDirs) rmSync(dir, { recursive: true, force: true });
    rmSync(FIXTURE_ROOT, { recursive: true, force: true });
  });

  /** .what = run, and track the proof dir for removal */
  const run = (input: { args: string[]; env?: Record<string, string>; cwd?: string }) => {
    const result = runProbe(input);
    // .note = deliberate mutation: a cleanup list, local to this suite, read once in afterAll
    if (result.proofDir) proofDirs.push(result.proofDir);
    return result;
  };

  given('[case1] the probe is asked for its contract', () => {
    when('[t0] help is asked', () => {
      const result = useThen('it runs', () => run({ args: ['help'] }));

      then('it exits 0 and names every option', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('--model');
        expect(result.stdout).toContain('--claude');
        expect(result.stdout).toMatchSnapshot();
      });

      then('it names the costs a run leaves: the proof dir, and a ✗ that exits 0', () => {
        expect(result.stdout).toContain('the dir stays after every run');
        expect(result.stdout).toContain('a ✗ exits 0 too');
        expect(result.stdout).toContain("scans this repo's actor dirs");
      });
    });

    when('[t4] help is asked through the args rhx injects', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--skill', 'transcript.resume.probe', '--repo', '.this', '--role', 'any', 'help'] }),
      );

      then('it strips the --skill/--repo/--role pairs and exits 0 with the help', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('🧮 transcript.resume.probe — does a compressed transcript still resume?');
      });
    });

    when('[t5] an unknown argument rides beside the args rhx injects', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--skill', 'transcript.resume.probe', '--bogus'] }),
      );

      then('the refusal echoes only what the caller typed', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('ran = rhx transcript.resume.probe --bogus');
        expect(result.stderr).not.toContain('--skill');
      });
    });

    when('[t1] --model has no value', () => {
      const result = useThen('it runs', () => run({ args: ['--model'] }));

      then('it refuses with exit 2 before any turn', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('✋ ConstraintError: absent value for --model');
        expect(result.proofDir).toBeNull();
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t2] an unknown argument is passed', () => {
      const result = useThen('it runs', () => run({ args: ['--bogus'] }));

      then('it refuses with exit 2, never drops it', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('✋ ConstraintError: unknown argument --bogus');
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t3] --claude names a file that is not executable', () => {
      const result = useThen('it runs', () => run({ args: ['--claude', NOT_EXEC] }));

      then('it refuses with exit 2 and names the flag to fix', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('✋ ConstraintError: no claude binary at');
        expect(result.stderr).toContain('--claude <bin>');
        expect(result.proofDir).toBeNull();
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case3] the probe runs outside a git repo', () => {
    when('[t0] the cwd is the filesystem root', () => {
      const result = useThen('it runs', () => run({ args: ['--claude', STUB], cwd: '/' }));

      then('it refuses with exit 2 and a qualified error, never a raw git error', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain(
          '✋ ConstraintError: the cwd is not inside a git repo, so no proof dir can be placed',
        );
        expect(result.stderr).not.toContain('fatal:');
        expect(result.proofDir).toBeNull();
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case2] the probe runs against a stub claude', () => {
    when('[t0] no login reaches the proof dir', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--claude', STUB], env: { NOT_LOGGED_IN: 'yes' } }),
      );

      then('it refuses with exit 2 and names the login fix', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain(
          '✋ ConstraintError: no claude login reached the proof dir, so no trial session could open',
        );
        expect(result.stderr).toContain('claude /login');
        expect(result.stderr).toContain('ANTHROPIC_API_KEY');
        expect(result.stderr).toContain('proof dir = .temp/transcript.resume.probe/<run>');
        expect(result.stderr).toContain('rhx rmsafe --path .temp/transcript.resume.probe/<run> --recursive');
        expect(result.stderr).toMatchSnapshot();
      });

      then('no trial session opens', () => {
        expect(result.proofDir).not.toBeNull();
        expect(existsSync(join(result.proofDir ?? '', 'config', 'projects'))).toEqual(false);
      });
    });

    when('[t8] the login refusal is an invalid api key, not a /login prompt', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--claude', STUB], env: { NOT_LOGGED_IN: 'apikey' } }),
      );

      then('it still reads as a login refusal, exit 2', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain(
          '✋ ConstraintError: no claude login reached the proof dir, so no trial session could open',
        );
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t4] the first turn crashes with no result json and no login fault', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--claude', STUB], env: { NO_RESULT: 'yes' } }),
      );

      then('it fails as a named malfunction with exit 1, and points at the logs', () => {
        expect(result.status).toEqual(1);
        expect(result.stderr).toContain('💥 MalfunctionError: turn 1 named no session_id');
        expect(result.stderr).toContain('unexpected crash in the renderer');
        expect(result.stderr).toContain('the full output is at .temp/transcript.resume.probe/<run>');
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t5] the first turn names a session but writes no transcript', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--claude', STUB], env: { NO_TRANSCRIPT: 'yes' } }),
      );

      then('it fails as a named malfunction with exit 1, before any compress', () => {
        expect(result.status).toEqual(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: no transcript for session <session> under the proof dir',
        );
        expect(result.stdout).toEqual([...TURN_LINES_FIRST, ''].join('\n'));
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t1] claude reads only a .jsonl, as 2.1.358 does', () => {
      const result = useThen('it runs', () => run({ args: ['--claude', STUB] }));

      then('it exits 0 with the ✓ verdict', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('--resume   · exit 1 · recalls the marker = no');
        expect(result.stdout).toContain('--continue · exit 0 · recalls the marker = no');
        expect(result.stdout).toContain('roundtrip = byte-identical');
        expect(result.stdout).toContain('--resume   · recalls the marker = yes');
        expect(result.stdout).toContain('✓ claude reads no .zst');
        expect(result.stdout).toMatchSnapshot();
      });

      then('the trial transcript sits in the proof dir, and no trial session lands in an actor dir', () => {
        expect(result.stdout).toContain('proof dir = .temp/transcript.resume.probe/<run>');
        expect(result.proofDir).not.toBeNull();
        expect(existsSync(join(result.proofDir ?? '', 'config', 'projects', 'stub'))).toEqual(true);
        expect(result.stdout).toContain("trial sessions found in this repo's actor dirs = 0");
      });

      then('it says each turn on stdout as it starts, then a blank line, then the tree', () => {
        expect(result.stdout.startsWith([...TURN_LINES_ALL, '', '🧮 transcript.resume.probe'].join('\n'))).toEqual(true);
      });

      then('it writes naught to stderr, since rhx shows a good run its stdout only', () => {
        expect(result.stderr).toEqual('');
      });
    });

    when('[t2] claude also reads a .jsonl.zst', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--claude', STUB], env: { READS_ZST: 'yes' } }),
      );

      then('it exits 0 with the ✗ verdict: a read .zst is a measure, not a fault', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('--resume   · exit 0 · recalls the marker = yes');
        expect(result.stdout).toContain('✗ the premise is false as stated');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t3] the .zst-only resume fails for a cause other than an absent session', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--claude', STUB], env: { RESUME_FAULT: 'yes' } }),
      );

      then('it fails as inconclusive with exit 1: a fault is not proof that claude refused', () => {
        expect(result.status).toEqual(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: the .zst-only --resume (t2a) faulted, so the measure is inconclusive',
        );
        expect(result.stderr).toContain("t2a exit 1 · 'API Error: 529 overloaded'");
        expect(result.stdout).toEqual([...TURN_LINES_ALL, ''].join('\n'));
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t6] the .zst-only continue faults', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--claude', STUB], env: { CONTINUE_FAULT: 'yes' } }),
      );

      then('it fails as inconclusive with exit 1, never a ✓', () => {
        expect(result.status).toEqual(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: the .zst-only --continue (t2b) faulted, so the measure is inconclusive',
        );
        expect(result.stdout).toEqual([...TURN_LINES_ALL, ''].join('\n'));
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t7] the resume after the inflate faults', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--claude', STUB], env: { RAW_RESUME_FAULT: 'yes' } }),
      );

      then('it fails as inconclusive with exit 1, never a false ✗', () => {
        expect(result.status).toEqual(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: the --resume after the inflate (t3) faulted, so the measure is inconclusive',
        );
        expect(result.stdout).toEqual([...TURN_LINES_ALL, ''].join('\n'));
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t9] the resume after the inflate answers for a session other than the trial', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--claude', STUB], env: { RAW_RESUME_OTHER_SESSION: 'yes' } }),
      );

      then('the session-id witness disagrees with the reply, so the run is inconclusive', () => {
        expect(result.status).toEqual(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: the --resume after the inflate (t3) answered for session',
        );
        expect(result.stderr).toContain('so the measure is inconclusive');
        expect(result.stdout).toEqual([...TURN_LINES_ALL, ''].join('\n'));
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t10] the resume after the inflate names the marker past column 80 of its reply', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--claude', STUB], env: { LONG_REPLY: 'yes' } }),
      );

      then('the recall reads the whole reply: exit 0 with the ✓ verdict, never a false ✗', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('--resume   · recalls the marker = yes');
        expect(result.stdout).toContain('✓ claude reads no .zst');
        // the quote is cut for display, and its cut is marked, so it never reads as the whole reply
        expect(result.stdout).toMatch(/recalls the marker = yes · says '[^'\n]{79}…'/);
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case5] the bare probe, where a shell function named claude shadows the binary', () => {
    when('[t0] no --claude is passed, and the PATH has a claude binary', () => {
      // a box whose shell wraps claude in a function (e.g. to route it through rhx enroll): the
      // probe must find the binary on PATH, never the function's name
      const result = useThen('it runs', () =>
        run({
          args: [],
          env: {
            PATH: `${FIXTURE_ROOT}:${process.env.PATH ?? ''}`,
            'BASH_FUNC_claude%%': '() { echo "the function ran, not the binary"; }',
          },
        }),
      );

      then('it resolves the binary on PATH and measures: exit 0 with the ✓ verdict', () => {
        expect(result.stderr).not.toContain('no claude binary at');
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('claude = 9.9.9 · <repo>/.temp/transcript.skills.test/claude');
        expect(result.stdout).toContain('✓ claude reads no .zst');
      });
    });
  });

  given('[case4] a trial session escapes into an actor dir of the repo', () => {
    when('[t0] the stub claude also writes the trial transcript into an actor dir', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--claude', STUB], env: { ESCAPE: 'yes' }, cwd: FIXTURE_REPO }),
      );

      then('the bound check bites: exit 1, and the hint names where to look', () => {
        expect(result.status).toEqual(1);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: 1 trial session file(s) landed in an actor dir, outside the proof dir',
        );
        expect(result.stderr).toContain(".agent/.actors/**/projects/**/<session>.jsonl*");
        expect(result.stdout).toEqual([...TURN_LINES_ALL, ''].join('\n'));
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t1] a trial session escapes and a turn also faults', () => {
      const result = useThen('it runs', () =>
        run({ args: ['--claude', STUB], env: { ESCAPE: 'yes', RAW_RESUME_FAULT: 'yes' }, cwd: FIXTURE_REPO }),
      );

      then('the escape is reported first, since it breaks the bound', () => {
        expect(result.status).toEqual(1);
        expect(result.stderr).toContain('1 trial session file(s) landed in an actor dir');
        expect(result.stderr).not.toContain('so the measure is inconclusive');
      });
    });
  });
});
