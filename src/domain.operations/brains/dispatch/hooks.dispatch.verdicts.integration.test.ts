import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { RUN_LACK_OPENERS } from '@src/domain.operations/invoke/constants';

import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** `gates.sh` is there for its one look at a marker, which a skip names the lift of */
const PARTS = ['gates', 'verdicts'].flatMap((part) => [
  join(__dirname, `../../../../bin/hooks.dispatch/${part}.sh`),
]);

/** one rule, its outcome known, read by `verdicts.sh` */
const DRIVER = `
__rhx_dispatch_functions=()
source "$1"
source "$2"
__rhx_dispatch_trigg=brain.onStop
__rhx_dispatch_place[0]='repo=.this/role=any/skill=guard'
__rhx_dispatch_address[0]='skill://repo=.this/role=any/skill=guard'
__rhx_dispatch_event="$EVENT"
__rhx_dispatch_base="$BASE"
__rhx_dispatch_n=1
__rhx_dispatch_span=60
__rhx_dispatch_form[0]="$FORM"
__rhx_dispatch_went[0]="$WENT"
__rhx_dispatch_code[0]="$CODE"
__rhx_dispatch_frame[0]="$FRAME"
__rhx_dispatch_told[0]="$TOLD"
__rhx_dispatch_timeout[0]=5
__rhx_dispatch_path[0]=''
__rhx_dispatch_command[0]='npx rhx guard'
__rhx_dispatch_dir[0]="\${BASE}0.d"
__rhx_dispatch_verdicts
printf '%s\\0' "\${__rhx_dispatch_code[0]}" "\${__rhx_dispatch_ours[0]}" "\${__rhx_dispatch_outs[0]}" "\${__rhx_dispatch_errs[0]}"
`;

const CLONE = '1a2b3c4d-0000-4000-8000-000000000001';

/** where a marker may be, from the root of a box */
const PLACES = {
  tree: 'tree/.agent/.cache/repo=rhachet/skill=mech/quarantine',
  grove: 'home/.rhachet/quarantine',
  unwritten: 'run/rhachet/ab12cd34/unwritten',
  'unwritten of a peer': 'run/rhachet/ef56ab78/unwritten',
};

const FORMS = ['triggs', 'onBrain'] as const;
const FRAME = '🪨 run solid skill repo=.this/role=any/skill=guard';
const ASK = '{"hookSpecificOutput":{"permissionDecision":"ask"}}';

/** a way a rule can end, and what claude is told of it, by the form its role declared it in */
interface VerdictCase {
  went: string;
  code?: number;
  stderr?: string;

  /** what an `rhx` inside it left in the private dir */
  stopped?: string;

  /** the exit claude reads, as a guard of each form, and as a hook that is no guard */
  expect: { triggs: number; onBrain: number; plain: number };

  /** in which form its denial is ours, so that a mend of it may pass; of a guard alone */
  ours: { triggs: string; onBrain: string };
}

const CASES: { description: string; given: VerdictCase }[] = [
  {
    description: 'ended, 0',
    given: {
      went: 'ended',
      code: 0,
      expect: { triggs: 0, onBrain: 0, plain: 0 },
      ours: { triggs: '', onBrain: '' },
    },
  },
  {
    description: 'ended, 2, by its own no',
    given: {
      went: 'ended',
      code: 2,
      stderr: '✋ ConstraintError: not on main\n',
      expect: { triggs: 2, onBrain: 2, plain: 2 },
      ours: { triggs: '', onBrain: '' },
    },
  },
  {
    description: 'ended, 1',
    given: {
      went: 'ended',
      code: 1,
      stderr: 'oops\n',
      expect: { triggs: 2, onBrain: 1, plain: 1 },
      ours: { triggs: 'broke', onBrain: '' },
    },
  },
  {
    description: 'ended, 201, by its own exit',
    given: {
      went: 'ended',
      code: 201,
      stderr: 'oops\n',
      expect: { triggs: 2, onBrain: 201, plain: 201 },
      ours: { triggs: 'broke', onBrain: '' },
    },
  },
  {
    description: 'ended, 2, by a crash that says so',
    given: {
      went: 'ended',
      code: 2,
      stderr: 'so far so good\n💥 MalfunctionError: jq is absent\n',
      expect: { triggs: 2, onBrain: 2, plain: 2 },
      ours: { triggs: 'broke', onBrain: 'broke' },
    },
  },
  {
    description: 'ended, 2, by a file bash cannot parse',
    given: {
      went: 'ended',
      code: 2,
      stderr: 'guard.sh: line 3: syntax error near unexpected token `fi`\n',
      expect: { triggs: 2, onBrain: 2, plain: 2 },
      ours: { triggs: 'broke', onBrain: 'broke' },
    },
  },
  ...Object.values(RUN_LACK_OPENERS)
    .flatMap((of) => [of.none('guard'), of.many('guard')])
    .flatMap((opener) => [
      {
        description: `ended, 2, as rhx said: ${opener}`,
        given: {
          went: 'ended',
          code: 2,
          stderr: `✋ ConstraintError: ${opener}\n`,
          expect: { triggs: 2, onBrain: 2, plain: 2 },
          ours: { triggs: 'broke', onBrain: 'broke' },
        },
      },
    ]),
  ...[
    'cancelled time.wall',
    'cancelled role-spent self',
    'cancelled repo-spent peers',
    'cancelled interrupted',
  ].flatMap((went) => [
    {
      description: went,
      given: {
        went,
        code: 137,
        expect: { triggs: 2, onBrain: 2, plain: 201 },
        ours: { triggs: went, onBrain: went },
      },
    },
  ]),
  {
    description: 'timedout',
    given: {
      went: 'timedout',
      code: 143,
      expect: { triggs: 2, onBrain: 124, plain: 124 },
      ours: { triggs: 'timedout', onBrain: '' },
    },
  },
  ...['refused quarantined', 'refused skill-full'].flatMap((went) => [
    {
      description: went,
      given: {
        went,
        code: 137,
        expect: { triggs: 2, onBrain: 2, plain: 1 },
        ours: { triggs: went, onBrain: went },
      },
    },
  ]),
  {
    description: 'lost',
    given: {
      went: 'lost',
      code: 137,
      expect: { triggs: 2, onBrain: 1, plain: 1 },
      ours: { triggs: 'lost', onBrain: '' },
    },
  },
  {
    description: 'ended, 0, over an rhx that a budget stopped',
    given: {
      went: 'ended',
      code: 0,
      stopped: 'cancelled time.wall',
      expect: { triggs: 2, onBrain: 2, plain: 201 },
      ours: { triggs: 'cancelled time.wall', onBrain: 'cancelled time.wall' },
    },
  },
  {
    description: 'timedout, over an rhx that a budget stopped before',
    given: {
      went: 'timedout',
      code: 143,
      stopped: 'cancelled iron.ram.size',
      expect: { triggs: 2, onBrain: 2, plain: 201 },
      ours: {
        triggs: 'cancelled iron.ram.size',
        onBrain: 'cancelled iron.ram.size',
      },
    },
  },
];

describe('hooks.dispatch/verdicts.sh', () => {
  const scene = useBeforeAll(async () => ({
    dir: genTempDir({ slug: 'dispatch-verdicts' }),
  }));

  let calls = 0;
  const verdictOf = (of: {
    event: string;
    form: (typeof FORMS)[number];
    went: string;
    code?: number;
    stdout?: string;
    stderr?: string;
    stopped?: string;
    frame?: string;
    told?: string;

    /** by what its words come back: a keeper's go through the journal */
    by?: 'pipe' | 'journal';

    /** the one marker on this box: its place, and its path there */
    marker?: { place: keyof typeof PLACES; path: string };
  }) => {
    calls += 1;
    const base = join(scene.dir, `${calls}.`);
    writeFileSync(`${base}0.out`, of.stdout ?? '');
    writeFileSync(`${base}0.err`, of.stderr ?? '');
    mkdirSync(`${base}0.d`);
    if (of.by === 'journal') writeFileSync(`${base}0.keeps`, '');
    if (of.stopped) writeFileSync(`${base}0.d/stopped`, `${of.stopped}\n`);
    const box = `${base}box`;
    for (const place of Object.values(PLACES))
      mkdirSync(join(box, place), { recursive: true });
    const tree = join(box, 'tree');
    writeFileSync(join(box, 'run/rhachet/ab12cd34/tree'), `${tree}\n`);
    writeFileSync(join(box, 'run/rhachet/ef56ab78/tree'), '/a/peer/tree\n');
    if (of.marker) {
      const marker = join(box, PLACES[of.marker.place], of.marker.path);
      mkdirSync(dirname(marker), { recursive: true });
      writeFileSync(marker, '{}');
    }
    const said = spawnSync('bash', ['-c', DRIVER, 'driver', ...PARTS], {
      cwd: tree,
      env: {
        HOME: join(box, 'home'),
        XDG_RUNTIME_DIR: join(box, 'run'),
        RHACHET_CLONE_SERIAL: CLONE,
        PATH: process.env.PATH,
        NO_COLOR: '1',
        BASE: base,
        EVENT: of.event,
        FORM: of.form,
        WENT: of.went,
        CODE: `${of.code ?? 0}`,
        FRAME: of.frame ?? '',
        TOLD: of.told ?? '',
      },
    });
    const [code, ours, stdout, stderr] = said.stdout
      .toString('utf8')
      .split('\0');
    return {
      code: Number(code),
      ours,
      stdout,
      stderr,
      noise: said.stderr.toString('utf8'),
    };
  };

  given('[case1] a guard', () => {
    CASES.forEach((thisCase, index) =>
      when(`[t${index}] ${thisCase.description}`, () => {
        FORMS.forEach((form) =>
          then(`declared by ${form}, it is as the table has it`, () => {
            const { expect: expected, ours, ...of } = thisCase.given;
            const verdict = verdictOf({ event: 'PreToolUse', form, ...of });
            expect(verdict.noise).toEqual('');
            expect({ code: verdict.code, ours: verdict.ours }).toEqual({
              code: expected[form],
              ours: ours[form],
            });

            // a denial of ours says so, and why
            expect(
              verdict.stderr?.includes(
                '✋ ConstraintError: guard gave no verdict, so this call is denied (`npx rhx guard`)\n   └─ reason = ',
              ),
            ).toEqual(ours[form] !== '');
          }),
        );
      }),
    );
  });

  given('[case2] a hook that is no guard', () => {
    CASES.forEach((thisCase, index) =>
      when(`[t${index}] ${thisCase.description}`, () => {
        FORMS.forEach((form) =>
          then(`declared by ${form}, it is as the table has it`, () => {
            const { expect: expected, ours: _ours, ...of } = thisCase.given;
            const verdict = verdictOf({ event: 'Stop', form, ...of });
            expect(verdict.noise).toEqual('');
            expect({ code: verdict.code, ours: verdict.ours }).toEqual({
              code: expected.plain,
              ours: '',
            });

            // whatever went wrong is told
            expect(verdict.stderr === '').toEqual(expected.plain === 0);
          }),
        );
      }),
    );
  });

  given('[case3] a guard that is an rhx call, so its frame is printed', () => {
    when('[t0] it asks, by json', () => {
      then('its json goes on as it is, with no frame ahead', () => {
        const verdict = verdictOf({
          event: 'PreToolUse',
          form: 'triggs',
          went: 'ended',
          stdout: ASK,
          stderr: 'a debug line\n',
          frame: FRAME,
        });
        expect(verdict.stdout).toEqual(ASK);
        expect(verdict.stderr).toEqual('');
      });
    });

    when('[t1] it allows, and prints a word', () => {
      then('its frame is ahead of that word, as rhx prints it', () => {
        const verdict = verdictOf({
          event: 'PreToolUse',
          form: 'triggs',
          went: 'ended',
          stdout: 'fine\n',
          frame: FRAME,
        });
        expect(verdict.stdout).toEqual(`\n${FRAME}\n\nfine\n`);
      });
    });

    when('[t2] it says no', () => {
      then('its frame, and its own words after', () => {
        const verdict = verdictOf({
          event: 'PreToolUse',
          form: 'triggs',
          went: 'ended',
          code: 2,
          stderr: '✋ ConstraintError: not on main\n',
          frame: FRAME,
        });
        expect(verdict.stderr).toMatchSnapshot();
        expect(verdict.stderr).toContain('✋ blocked by constraints');
      });
    });

    when('[t3] it asks by json, and then crashes', () => {
      then('the crash stands, not the ask', () => {
        const verdict = verdictOf({
          event: 'PreToolUse',
          form: 'triggs',
          went: 'ended',
          code: 1,
          stdout: ASK,
          frame: FRAME,
        });
        expect(verdict.code).toEqual(2);
        expect(verdict.ours).toEqual('broke');
      });
    });
  });

  given('[case4] what a settler said of it', () => {
    when('[t0] a budget cancelled a guard', () => {
      then('our denial comes first, and that is its detail', () => {
        const verdict = verdictOf({
          event: 'PreToolUse',
          form: 'triggs',
          went: 'cancelled time.wall',
          told: '✋ ConstraintError: strike 1 of 3\n',
        });
        expect(verdict.stderr).toMatchSnapshot();
        expect(verdict.stderr).toMatch(
          /^✋ ConstraintError: guard gave no verdict/,
        );
        expect(verdict.stderr).toMatch(
          /\n✋ ConstraintError: strike 1 of 3\n$/,
        );
      });
      then('what the guard itself had said by then is ahead of both', () => {
        const verdict = verdictOf({
          event: 'PreToolUse',
          form: 'triggs',
          went: 'cancelled time.wall',
          stderr: 'the tide is out',
          told: '✋ ConstraintError: strike 1 of 3\n',
        });
        expect(verdict.stderr).toMatch(
          /^the tide is out\n✋ ConstraintError: guard gave no verdict/,
        );
      });
    });

    when('[t1] a budget cancelled a plain hook', () => {
      const STRUCK = {
        event: 'Stop',
        form: 'triggs',
        went: 'cancelled time.wall',
        frame: FRAME,
        told: '✋ ConstraintError: strike 1 of 3\n   └─ much more\n',
      } as const;
      const LINE =
        '🪝 brain.hooks.dispatch cancelled `npx rhx guard` on hook://brain.onStop, since it went past its budget, `time.wall`\n';

      then('it is one line with its key', () => {
        expect(verdictOf(STRUCK)).toMatchObject({
          code: 201,
          ours: '',
          noise: '',
          stderr: LINE,
        });
      });
      then('on any other event, it says that a stop tells the rest', () => {
        const verdict = verdictOf({ ...STRUCK, event: 'UserPromptSubmit' });
        expect(verdict.code).toEqual(201);
        expect(verdict.stderr).toMatch(
          /`time\.wall` · the rest is told at a stop\n$/,
        );
      });
      then('what it had said by then goes ahead of that line', () => {
        expect(
          verdictOf({ ...STRUCK, stderr: 'the tide is out' }).stderr,
        ).toEqual(`the tide is out\n${LINE}`);
      });
      then('an rhx inside its shell line is named as such', () => {
        const verdict = verdictOf({
          ...STRUCK,
          went: 'ended',
          stopped: 'cancelled time.wall',
          frame: '',
          told: '',
        });
        expect(verdict.code).toEqual(201);
        expect(verdict.stderr).toContain(
          'cancelled a skill that `npx rhx guard` calls on hook://brain.onStop',
        );
        expect(verdict.stderr).toMatchSnapshot();
      });
    });

    when('[t2] a plain hook was ended, and no one is struck for it', () => {
      then('its settler has the one word of it, so that is said whole', () => {
        const told = '✋ ConstraintError: the any role is full\n   └─ why\n';
        for (const went of [
          'cancelled role-spent peers',
          'cancelled interrupted',
        ])
          expect(
            verdictOf({ event: 'Stop', form: 'triggs', went, told }),
          ).toMatchObject({ code: 201, stderr: told });
      });
    });
  });

  given('[case5] a stop hook that is a keeper, and refuses', () => {
    const REFUSAL = {
      event: 'Stop',
      form: 'triggs',
      went: 'ended',
      code: 2,
      by: 'journal',
    } as const;
    const LOST = 'its reason may have been lost (`npx rhx guard`)';

    when('[t0] the journal gave back no word of it', () => {
      for (const frame of ['', FRAME])
        then(`it is refused, and says so, ${frame ? 'framed' : 'bare'}`, () => {
          const verdict = verdictOf({ ...REFUSAL, stderr: ' \n', frame });
          expect(verdict).toMatchObject({ code: 2, ours: '', noise: '' });
          expect(verdict.stderr).toContain(LOST);
          expect(verdict.stderr).toContain('└─ solve = run the rule alone');
        });
    });
    when('[t1] its reason came back', () => {
      then('that is what it says', () => {
        const stderr = '✋ ConstraintError: wax the board\n';
        const verdict = verdictOf({ ...REFUSAL, stderr });
        expect(verdict).toMatchObject({ code: 2, stderr });
      });
    });
    when('[t2] it allows, or it is no keeper', () => {
      then('no word is said of a reason', () => {
        for (const other of [{ code: 0 }, { by: 'pipe' as const }])
          expect(verdictOf({ ...REFUSAL, ...other }).stderr).toEqual('');
      });
    });
  });

  given('[case6] a plain hook that was turned away', () => {
    const SKIP = {
      event: 'Stop',
      form: 'triggs',
      went: 'refused quarantined',
      frame: FRAME,
      told: '✋ ConstraintError: guard is quarantined\n   └─ much more\n',
    } as const;
    const OWN = 'repo=.this/role=any/skill=guard';
    const ALL = 'repo=all/role=all/skill=all';
    const ON = 'trigg=hook%3A%2F%2Fbrain.onStop';
    const SKILL = `--skill skill://${OWN}`;
    const lineOf = (why: string): string =>
      `🪝 brain.hooks.dispatch skipped \`npx rhx guard\` on hook://brain.onStop, since ${why}\n`;

    const MARKERS: {
      description: string;
      given: { place: keyof typeof PLACES; path: string };
      expect: { flags: string };
    }[] = [
      {
        description: 'of it, on this hook',
        given: { place: 'tree', path: `${OWN}/${ON}/clone=all.json` },
        expect: { flags: `${SKILL} --trigg hook://brain.onStop` },
      },
      {
        description: 'of it, on every trigg',
        given: { place: 'tree', path: `${OWN}/trigg=all/clone=all.json` },
        expect: { flags: SKILL },
      },
      {
        description: 'of every skill on this hook, for this clone alone',
        given: { place: 'tree', path: `${ALL}/${ON}/clone=${CLONE}.json` },
        expect: { flags: `--trigg hook://brain.onStop --clone @:${CLONE}` },
      },
      {
        description: 'of it, for the whole box',
        given: { place: 'grove', path: `${OWN}/${ON}/clone=all.json` },
        expect: {
          flags: `${SKILL} --trigg hook://brain.onStop --scope grove`,
        },
      },
      {
        description: 'of it, that waits in ram, since the disk is full',
        given: { place: 'unwritten', path: `${OWN}/${ON}/clone=all.json` },
        expect: { flags: `${SKILL} --trigg hook://brain.onStop` },
      },
    ];
    MARKERS.forEach((thisCase, index) =>
      when(`[t${index}] by a marker ${thisCase.description}`, () => {
        then('it is one line, with the command that lifts that one', () => {
          expect(verdictOf({ ...SKIP, marker: thisCase.given })).toMatchObject({
            code: 1,
            ours: '',
            noise: '',
            stderr: lineOf(
              `it is quarantined · once its reason is gone, lift it with \`rhx roles mech quarantine del ${thisCase.expect.flags} --mode apply\``,
            ),
          });
        });
      }),
    );

    when('[t5] its marker is gone by then, or is of a peer worktree', () => {
      then('it says the next one runs, and names no lift', () => {
        for (const marker of [
          undefined,
          {
            place: 'unwritten of a peer' as const,
            path: `${OWN}/${ON}/clone=all.json`,
          },
        ])
          expect(verdictOf({ ...SKIP, marker }).stderr).toEqual(
            lineOf(
              'it is quarantined · it was lifted since, so the next one runs',
            ),
          );
      });
    });

    for (const [index, [cause, whose]] of (
      [
        ['skill-full', 'its skill'],
        ['role-full', 'its role'],
        ['repo-full', 'this repo'],
      ] as const
    ).entries())
      when(`[t${6 + index}] by ${cause}`, () => {
        then('it is one line, and says that no one is struck', () => {
          const { stderr } = verdictOf({ ...SKIP, went: `refused ${cause}` });
          expect(stderr).toEqual(
            lineOf(
              `${whose} is full, and no room came up in time · no one is struck`,
            ),
          );
          expect(stderr).toMatchSnapshot();
        });
      });

    when('[t9] it is turned away for a cause it has no words for', () => {
      then('it is one line, with the cause as it came', () => {
        const { stderr } = verdictOf({ ...SKIP, went: 'refused tide-out' });
        expect(stderr).toEqual(
          lineOf('it was turned away, `tide-out` · no one is struck'),
        );
        expect(stderr).toMatchSnapshot();
      });
    });

    when('[t10] it is an rhx inside its shell line', () => {
      then('the line has its own words, and then the skip', () => {
        const verdict = verdictOf({
          ...SKIP,
          went: 'ended',
          stopped: 'refused quarantined',
          stderr: 'the tide is out',
          frame: '',
          told: '',
        });
        expect(verdict.code).toEqual(1);
        expect(verdict.stderr).toEqual(
          'the tide is out\n🪝 brain.hooks.dispatch skipped a skill that `npx rhx guard` calls on hook://brain.onStop, since it is quarantined · `rhx roles mech quarantine get` has the command that lifts it\n',
        );
        expect(verdict.stderr).toMatchSnapshot();
      });
    });
  });
});
