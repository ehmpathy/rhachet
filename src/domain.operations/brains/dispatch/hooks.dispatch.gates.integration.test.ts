import { MalfunctionError } from 'helpful-errors';
import { now } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleHookDispatch,
  PLAIN,
} from '@src/.test/infra/genSampleHookDispatch';
import type { SAMPLE_MECH_FILES_ASK } from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import { setMechQuarantineOrder } from '@src/domain.operations/mech/quarantine/setMechQuarantineOrder';
import { genMechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(120_000);

const HELLO = 'skill://repo=.this/role=any/skill=say.hello';

const useDispatch = (slug: string, files: SAMPLE_MECH_FILES_ASK = {}) => {
  const scene = useBeforeAll(async () =>
    genSampleHookDispatch({ slug, files }),
  );
  afterAll(() => scene.teardown());
  return scene;
};
type Scene = Awaited<ReturnType<typeof genSampleHookDispatch>>;

const WALL = ['skills: { say.hello: { budget: { time: { wall: PT0.5S } } } }'];

/** what is told, with this run's own paths, pids, and times left out */
const asStable = (scene: Scene, text: string): string =>
  text
    .split(scene.gitroot)
    .join('<tree>')
    .replace(/pid \d+/g, 'pid <pid>')
    .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<time>')
    .replace(/measured [\d.]+s/g, 'measured <span>')
    .replace(/cpu share = .*/g, 'cpu share = <share>')
    .replace(/killed = \d+ at once/g, 'killed = <count> at once');

/** by hand, as a person would: on that hook; or in ram alone, where one waits that a full disk would not take */
const quarantine = async (
  scene: Scene,
  of: { trigg: string; at: 'tree' | 'unwritten' },
): Promise<void> => {
  const envWas = process.env;
  process.env = { ...envWas, ...scene.env };
  try {
    const tree = genMechTreeDir({ gitroot: scene.gitroot });
    if (!tree)
      throw new MalfunctionError('no runtime dir for this worktree', {
        gitroot: scene.gitroot,
      });
    const reach = { skill: HELLO, trigg: of.trigg, clone: null };
    const reason = 'it eats the disk';
    const by = { actor: null, clone: null };
    if (of.at === 'tree')
      await setMechQuarantineOrder(
        { reach, scope: 'tree', reason, by, now: now() },
        { tree },
      );
    if (of.at === 'unwritten')
      daoMechQuarantineOrder.set({
        place: { kind: 'unwritten', runtime: tree.dir },
        reach,
        order: new MechQuarantineOrder({
          ...reach,
          tree: scene.gitroot,
          set: { occurredAt: now(), by },
          grounds: { reason },
          liftedBefore: null,
        }),
      });
  } finally {
    process.env = envWas;
  }
};

describe('hooks.dispatch, each rule under its gate', () => {
  given('[case1] hooks that no budget reaches', () => {
    const scene = useDispatch('dispatch-plain');

    when('[t0] a guard allows', () => {
      then(
        'the call goes on, and there is one record of it, watched',
        async () => {
          const said = await scene.fire({
            rules: [scene.ruleOfSkill({ name: 'say.hello', does: 'echo ok' })],
          });
          expect(said).toMatchObject({ code: 0, stderr: '' });
          expect(said.stdout).toContain('ok\n');
          await getUntilSo(() => scene.getAllRecords().length === 1);
          expect(scene.getAllRecords()).toMatchObject([
            {
              invoked: {
                trigg: 'hook://brain.onTool',
                invoke: 'npx rhx say.hello',
              },
              outcome: { watch: 'watched', how: 'ended', exit: 0 },
            },
          ]);
          expect(scene.getAllLeft()).toEqual([]);
        },
      );
    });
    when('[t1] a guard denies, beside one that hangs', () => {
      then('the denial is out by the timeout of the other', async () => {
        const said = await scene.fire({
          rules: [
            scene.ruleOfSkill({ name: 'say.no', does: 'echo no >&2; exit 2' }),
            scene.ruleOfLine({ does: 'sleep 60', timeoutSeconds: 1 }),
          ],
        });
        expect(said.code).toEqual(2);
        expect(said.stderr).toContain('no\n');
        expect(said.stderr).toContain('hook rule timed out after 1s');
        expect(said.wallMs).toBeLessThan(10_000);
        expect(scene.getAllLeft()).toEqual([]);
      });
    });
    when('[t2] ten rules at once', () => {
      then('each has a record, and their words are in order', async () => {
        const before = scene.getAllRecords().length;
        const said = await scene.fire({
          event: 'UserPromptSubmit',
          rules: Array.from({ length: 10 }, (_, index) =>
            scene.ruleOfSkill({
              name: `say.${index}`,
              does: `echo said ${index}`,
              event: 'UserPromptSubmit',
            }),
          ),
        });
        expect(said.code).toEqual(0);
        expect(said.stdout.match(/said \d/g)).toEqual(
          Array.from({ length: 10 }, (_, index) => `said ${index}`),
        );
        await getUntilSo(() => scene.getAllRecords().length === before + 10);
      });
    });
    when('[t3] a rule lists the functions and the names it sees', () => {
      then('none of them is of the dispatcher', async () => {
        const said = await scene.fire({
          rules: [
            scene.ruleOfSkill({
              name: 'say.hello',
              does: 'declare -F; compgen -v | grep rhx_dispatch; echo end',
            }),
          ],
        });
        expect(said.stdout).toContain('end\n');
        expect(said.stdout).not.toContain('__rhx');
      });
    });
    when('[t4] a rule asks what we gave it', () => {
      then('it has a dir of its own, and no name of a hook', async () => {
        const said = await scene.fire({
          rules: [
            scene.ruleOfSkill({
              name: 'say.hello',
              does: 'echo "$RHACHET_MECH_DIR|${RHACHET_MECH_HOOK-none}"; command -v systemd-run',
            }),
          ],
        });
        expect(said.stdout).toContain(
          `${join(scene.gitroot, '.agent/.cache/repo=.this/role=any/skill=say.hello')}|none\n`,
        );
        expect(said.stdout).toContain('/mech.refuse/systemd-run\n');
      });
    });
  });

  given('[case2] a budget of half a second', () => {
    // a repo for each form, so the first breach of each is its first strike
    const scenes = {
      onBrain: useDispatch('dispatch-wall-onbrain', { own: WALL }),
      triggs: useDispatch('dispatch-wall-triggs', { own: WALL }),
    };
    const scene = scenes.onBrain;

    for (const [index, form] of (['onBrain', 'triggs'] as const).entries())
      when(`[t${index}] a guard declared under ${form} is past it`, () => {
        then(
          'the call is denied, in our words, with what would pass',
          async () => {
            const ofForm = scenes[form];
            const said = await ofForm.fire({
              rules: [
                ofForm.ruleOfSkill({
                  name: 'say.hello',
                  does: 'sleep 30',
                  form,
                }),
              ],
            });
            expect(said.code).toEqual(2);
            expect(said.wallMs).toBeLessThan(10_000);
            expect(asStable(ofForm, said.stderr)).toMatchSnapshot();
            expect(ofForm.getAllPids()).toEqual([]);
          },
        );
      });
    when('[t2] a plain hook is past it, beside a peer', () => {
      then('the event goes on with 201, and the peer was heard', async () => {
        // but for a `-p` clone, the stop would be refused by the word of what was cancelled
        const event = 'Stop';
        const said = await scene.fire({
          event,
          env: { RHACHET_CLONE_LEAF: '1' },
          rules: [
            scene.ruleOfSkill({ name: 'say.hello', does: 'sleep 30', event }),
            scene.ruleOfSkill({
              name: 'say.peer',
              does: 'echo peer > "$RHACHET_MECH_DIR/heard"',
              event,
            }),
          ],
        });
        expect(said.code).toEqual(201);
        expect(said.stderr.trimEnd().split('\n')).toHaveLength(1);
        expect(said.stderr).toContain('say.hello.sh');
        expect(said.stderr).toContain('time.wall');
        expect(asStable(scene, said.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case3] a plain command, with an rhx in it', () => {
    const scene = useDispatch('dispatch-line', { own: WALL });
    const line = './node_modules/.bin/rhx say.hello 2>/dev/null || true';

    when('[t0] its rhx is past its budget, and the line hides it', () => {
      then('the call is denied all the same', async () => {
        scene.ruleOfSkill({ name: 'say.hello', does: 'sleep 30' });
        const said = await scene.fire({
          rules: [scene.ruleOfLine({ does: line })],
        });
        expect(said.code).toEqual(2);
        expect(said.stderr).toContain('guard gave no verdict');
        expect(said.stderr).toContain('time.wall');
        await getUntilSo(() => scene.getAllRecords().length === 2);
        expect(
          scene
            .getAllRecords()
            .flatMap((record) => [
              `${record.invoked.skill} ${record.outcome.how}`,
            ])
            .sort(),
        ).toEqual([`${PLAIN} ended`, `${HELLO} cancelled`].sort());
        expect(scene.getAllLeft()).toEqual([]);
      });
    });
    when('[t1] its rhx allows by json', () => {
      then('claude reads the json, with no frame ahead', async () => {
        const json =
          '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask"}}';
        scene.ruleOfSkill({ name: 'say.hello', does: `echo '${json}'` });
        const said = await scene.fire({
          rules: [scene.ruleOfLine({ does: line })],
        });
        expect(said).toMatchObject({ code: 0, stdout: `${json}\n` });
      });
    });
  });

  given('[case4] a guard that broke, or is quarantined', () => {
    const scene = useDispatch('dispatch-cure');
    const PATH = '.agent/repo=.this/role=any/skills/say.hello.sh';
    const editOf = (path: string) => ({
      tool_name: 'Edit',
      tool_input: { file_path: join(scene.gitroot, path) },
    });
    const broken = (form: 'onBrain' | 'triggs', does: string) =>
      scene.ruleOfSkill({ name: 'say.hello', does, form });

    when('[t0] it has a syntax error', () => {
      then('a call is denied, and the edit that mends it passes', async () => {
        const rules = [broken('onBrain', 'if then')];
        const denied = await scene.fire({ rules });
        expect(denied.code).toEqual(2);
        expect(asStable(scene, denied.stderr)).toMatchSnapshot();
        const beside = await scene.fire({ rules, payload: editOf('src/a.ts') });
        expect(beside.code).toEqual(2);
        const mend = await scene.fire({ rules, payload: editOf(PATH) });
        expect(mend).toMatchObject({ code: 0, stderr: '' });
      });
    });
    when('[t1] it ends with 1', () => {
      then(
        'under triggs the call is denied; of the old form it passes',
        async () => {
          const denied = await scene.fire({
            rules: [broken('triggs', 'exit 1')],
          });
          expect(denied.code).toEqual(2);
          expect(denied.stderr).toContain('it crashed, exit 1');
          const passed = await scene.fire({
            rules: [broken('onBrain', 'exit 1')],
          });
          expect(passed.code).toEqual(1);
        },
      );
    });
    when('[t2] it says no by itself, on a call that would mend it', () => {
      then('it is obeyed', async () => {
        const said = await scene.fire({
          rules: [broken('triggs', 'echo no >&2; exit 2')],
          payload: editOf(PATH),
        });
        expect(said.code).toEqual(2);
        expect(said.stderr).not.toContain('gave no verdict');
      });
    });
    when('[t3] a peer asks by json, on a call that mends it', () => {
      then('the ask goes on', async () => {
        const json = '{"hookSpecificOutput":{"permissionDecision":"ask"}}';
        const said = await scene.fire({
          rules: [
            broken('triggs', 'exit 1'),
            scene.ruleOfSkill({ name: 'say.ask', does: `echo '${json}'` }),
          ],
          payload: editOf(PATH),
        });
        expect(said).toMatchObject({ code: 0, stdout: `${json}\n` });
      });
      then('so does a word of a peer for the person', async () => {
        const json = '{"systemMessage":"the tide is out"}';
        const said = await scene.fire({
          rules: [
            scene.ruleOfSkill({ name: 'say.tide', does: `echo '${json}'` }),
          ],
          payload: editOf(PATH),
        });
        expect(said).toMatchObject({ code: 0, stdout: `${json}\n` });
      });
    });
    when('[t4] it is quarantined by hand', () => {
      const denials = useBeforeAll(async () => {
        await quarantine(scene, { trigg: 'hook://brain.onTool', at: 'tree' });
        const rules = [broken('onBrain', 'echo ran > "$RHACHET_MECH_DIR/ran"')];
        return {
          gated: await scene.fire({ rules }),
          bare: await scene.fire({
            rules,
            env: { XDG_RUNTIME_DIR: '/nowhere' },
          }),
          edit: await scene.fire({ rules, payload: editOf(PATH) }),
          lift: await scene.fire({
            rules,
            payload: {
              tool_input: {
                command: `rhx roles mech quarantine del --skill ${HELLO}`,
              },
            },
          }),
        };
      });
      then('it is refused, by its gate and with none', () => {
        expect(denials.gated.code).toEqual(2);
        expect(asStable(scene, denials.gated.stderr)).toMatchSnapshot();
        expect(denials.bare.code).toEqual(2);
        expect(denials.bare.stderr).toContain('it is quarantined');
      });
      then('its lift passes, and an edit of it does not', () => {
        expect(denials.lift.code).toEqual(0);
        expect(denials.edit.code).toEqual(2);
      });
    });
  });

  given('[case5] no gate can take a rule', () => {
    const scene = useDispatch('dispatch-no-gate', { own: WALL });
    const env = { XDG_RUNTIME_DIR: '/nowhere' };

    when('[t0] a guard allows, and one denies', () => {
      then('each is heard, and each is on record, unwatched', async () => {
        const allowed = await scene.fire({
          rules: [scene.ruleOfSkill({ name: 'say.hello', does: 'echo ok' })],
          env,
        });
        expect(allowed).toMatchObject({ code: 0, stderr: '' });
        const denied = await scene.fire({
          rules: [scene.ruleOfSkill({ name: 'say.hello', does: 'exit 2' })],
          env,
        });
        expect(denied.code).toEqual(2);
        await getUntilSo(() => scene.getAllRecords().length === 2);

        // each is put on record by a process of its own, so either may land first
        const exitOf = ({ outcome }: MechInvocationRecord): number =>
          'exit' in outcome ? (outcome.exit ?? -1) : -1;
        const records = [...scene.getAllRecords()].sort(
          (a, b) => exitOf(a) - exitOf(b),
        );
        expect(records).toMatchObject([
          { outcome: { watch: 'unwatched', how: 'ended', exit: 0 } },
          { outcome: { watch: 'unwatched', how: 'ended', exit: 2 } },
        ]);
      });
    });
  });

  given('[case6] a call of a skill that is not there', () => {
    const scene = useDispatch('dispatch-lack');
    when('[t0] a guard is such a call', () => {
      then('the call is denied, and the guard is said to lack it', async () => {
        const said = await scene.fire({
          rules: [
            scene.ruleOfLine({ does: './node_modules/.bin/rhx say.gone' }),
          ],
        });
        expect(said.code).toEqual(2);
        expect(said.stderr).toContain('its skill was not found');
      });
    });
  });

  given('[case7] a budget that lets two at once, and a MiB on disk', () => {
    const scene = useDispatch('dispatch-width', {
      own: [
        'skills:',
        '  say.hello: { budget: { proc: { width: 2 } } }',
        "  use.testdb: { budget: { iron: { disk: { size: 'MiB 1' } } } }",
      ],
    });

    when('[t0] seven tool calls come at once', () => {
      then('each is judged in its turn, and none is denied', async () => {
        const rules = [
          scene.ruleOfSkill({ name: 'say.hello', does: 'sleep 0.2; echo ok' }),
        ];
        const all = await Promise.all(
          Array.from({ length: 7 }, () => scene.fire({ rules })),
        );
        expect(all).toMatchObject(
          Array.from({ length: 7 }, () => ({ code: 0, stderr: '' })),
        );
        await getUntilSo(() => scene.getAllRecords().length === 7);
        for (const record of scene.getAllRecords())
          expect(record).toMatchObject({
            outcome: { how: 'ended' },
            strike: null,
          });
      });
    });
    when('[t1] a guard writes in its own dir, and in another', () => {
      then('its fence lets the one, and refuses the other', async () => {
        const said = await scene.fire({
          rules: [
            scene.ruleOfSkill({
              name: 'use.testdb',
              does: 'echo a > "$RHACHET_MECH_DIR/a" && echo own; echo b 2>/dev/null > ./b || echo no',
            }),
          ],
        });
        expect(said.code).toEqual(0);
        expect(said.stdout).toContain('own\nno\n');
      });
    });
    when('[t2] a guard writes past its MiB', () => {
      then('the call is denied, by that key', async () => {
        const said = await scene.fire({
          rules: [
            scene.ruleOfSkill({
              name: 'use.testdb',
              does: 'head -c 3M /dev/zero > "$RHACHET_MECH_DIR/big"; sleep 30',
            }),
          ],
        });
        expect(said.code).toEqual(2);
        expect(said.stderr).toContain('iron.disk.size');
        expect(said.wallMs).toBeLessThan(10_000);
      });
    });
  });

  given('[case8] a plain command that leaves its rhx behind', () => {
    const scene = useDispatch('dispatch-behind');

    when('[t0] the command is over, and its private dir with it', () => {
      then('that rhx goes on to its own end, as that hook', async () => {
        scene.ruleOfSkill({
          name: 'say.hello',
          does: 'sleep 1; echo done > "$RHACHET_MECH_DIR/done"',
        });
        const said = await scene.fire({
          rules: [
            scene.ruleOfLine({
              does: './node_modules/.bin/rhx say.hello > /dev/null 2>&1 & sleep 0.5',
            }),
          ],
        });
        expect(said.code).toEqual(0);
        expect(scene.getAllLeft()).toEqual([]);
        await getUntilSo(() => scene.getAllRecords().length === 2);
        expect(
          existsSync(
            join(
              scene.gitroot,
              '.agent/.cache/repo=.this/role=any/skill=say.hello/done',
            ),
          ),
        ).toEqual(true);
        expect(
          scene
            .getAllRecords()
            .find((record) => record.invoked.skill === HELLO),
        ).toMatchObject({
          invoked: { trigg: 'hook://brain.onTool' },
          outcome: { how: 'ended', exit: 0 },
        });
      });
    });
  });

  given('[case8.1] a rule that leaves a shell of its own behind', () => {
    const scene = useDispatch('dispatch-shell-left');

    when('[t0] that shell runs no program', () => {
      then('it is told as that, and never as the dispatcher', async () => {
        const said = await scene.fire({
          rules: [
            scene.ruleOfSkill({
              name: 'say.hello',
              does: 'mkfifo "$RHACHET_MECH_DIR/tide"\n( read -r -t 5 _ <> "$RHACHET_MECH_DIR/tide" ) < /dev/null > /dev/null 2>&1 &',
            }),
          ],
        });
        expect(said.code).toEqual(0);
        await getUntilSo(() => scene.getAllRecords().length === 1);
        expect(scene.getAllRecords()).toMatchObject([
          {
            outcome: { how: 'ended', exit: 0 },
            report: { cleanup: { left: ['a shell of its own'] } },
          },
        ]);
      });
    });
  });

  given('[case9] a gate that is alive, and stuck', () => {
    const scene = useBeforeAll(async () => {
      const amid = await genSampleHookDispatch({
        slug: 'dispatch-stuck-amid',

        // with a budget, all that is in its node ends with it
        files: {
          own: ['skills: { say.hello: { budget: { time: { wall: PT5M } } } }'],
        },
      });
      const early = await genSampleHookDispatch({
        slug: 'dispatch-stuck-early',
        files: {},
        instead: {
          'mech.gate': `case "$*" in join*say.hello*) kill -STOP $$ ;; esac\nexec '${amid.gate}' "$@"`,
        },
      });
      return { amid, early };
    });
    afterAll(() => {
      scene.amid.teardown();
      scene.early.teardown();
    });
    const rulesOf = (of: Scene) => [
      of.ruleOfSkill({
        name: 'say.hello',
        does: 'touch "$RHACHET_MECH_DIR/began"; sleep 90',
        timeoutSeconds: 2,
      }),
      of.ruleOfSkill({ name: 'say.no', does: 'echo no >&2; exit 2' }),
    ];
    const pathOfBegan = (of: Scene): string =>
      join(
        of.gitroot,
        '.agent/.cache/repo=.this/role=any/skill=say.hello/began',
      );

    // .note = both at once, since each takes the whole span of an event
    const said = useBeforeAll(async () => {
      const dispatcher: number[] = [];
      const amid = scene.amid.fire({
        rules: rulesOf(scene.amid),
        onSpawn: (pid) => dispatcher.push(pid),
      });
      const early = scene.early.fire({ rules: rulesOf(scene.early) });
      await getUntilSo(() => existsSync(pathOfBegan(scene.amid)));

      // its gate alone: the guard's may be at work still, and one stopped there would deny naught. the gate is
      //   one of those that the dispatcher we fired began, so no process of anyone else can be the one stopped
      const gates = getAllGatesOf(scene.amid, HELLO);
      for (const pid of dispatcher.flatMap((root) => getAllBelow(root)))
        if (gates.includes(pid)) process.kill(pid, 'SIGSTOP');
      return { amid: await amid, early: await early };
    });

    for (const [index, moment] of (['amid', 'early'] as const).entries())
      when(
        `[t${index}] it is stopped ${moment === 'amid' ? 'as its rule runs' : 'before its rule may start'}, beside a guard that denies`,
        () => {
          then(
            'the denial is out within the span of the event, and a word more',
            () => {
              expect(said[moment].code).toEqual(2);
              expect(said[moment].stderr).toContain('no\n');
              expect(said[moment].stderr).toContain('its gate died');
              expect(said[moment].wallMs).toBeLessThan(70_000);
            },
          );
          then('neither the gate nor its rule is alive', async () => {
            await getUntilSo(() => getAllGatesOf(scene[moment]).length === 0);
            await getUntilSo(() => scene[moment].getAllPids().length === 0);
            expect(scene[moment].getAllLeft()).toEqual([]);
          });
          then(
            `its rule ${moment === 'amid' ? 'had begun' : 'never ran'}`,
            () => {
              expect(existsSync(pathOfBegan(scene[moment]))).toEqual(
                moment === 'amid',
              );
            },
          );
        },
      );
  });

  given('[case10] a program of ours that hangs', () => {
    const hangs = 'sleep 30';
    const scene = useBeforeAll(async () => ({
      aid: await genSampleHookDispatch({
        slug: 'dispatch-aid-hangs',
        files: {},
        instead: { 'run.bun.rhachet-roles.bc': hangs },
      }),
      gate: await genSampleHookDispatch({
        slug: 'dispatch-gate-hangs',
        files: {},
        instead: { 'mech.gate': hangs },
      }),
      none: await genSampleHookDispatch({
        slug: 'dispatch-gate-gone',
        files: {},
        instead: { 'mech.gate': null },
      }),
      half: await genSampleHookDispatch({
        slug: 'dispatch-half',
        files: {},
        instead: { 'hooks.dispatch': null },
      }),
    }));
    afterAll(() => {
      for (const one of [scene.aid, scene.gate, scene.none, scene.half])
        one.teardown();
    });

    when('[t0] it is asked for the cures of a guard that broke', () => {
      then('the denial stands, within 3 s', async () => {
        const { aid } = scene;
        const said = await aid.fire({
          rules: [
            aid.ruleOfSkill({
              name: 'say.hello',
              does: 'exit 1',
              form: 'triggs',
            }),
          ],
        });
        expect(said.code).toEqual(2);
        expect(said.stderr).toContain('it crashed, exit 1');
        expect(said.wallMs).toBeLessThan(8_000);
      });
    });
    when('[t1] it is asked for the pipes', () => {
      then('the rules run as with no gate', async () => {
        const { gate } = scene;
        const said = await gate.fire({
          rules: [gate.ruleOfSkill({ name: 'say.hello', does: 'exit 2' })],
        });
        expect(said.code).toEqual(2);
        expect(said.wallMs).toBeLessThan(8_000);
      });
    });
    when('[t2] this install has no gate', () => {
      then('a guard is heard, and one in quarantine is refused', async () => {
        const { none } = scene;
        const rules = [
          none.ruleOfSkill({ name: 'say.hello', does: 'echo ok' }),
        ];
        expect((await none.fire({ rules })).code).toEqual(0);
        await quarantine(none, { trigg: 'hook://brain.onTool', at: 'tree' });
        const refused = await none.fire({ rules });
        expect(refused.code).toEqual(2);
        expect(refused.stderr).toContain('it is quarantined');
      });
    });
    when('[t3] its watchdog ends, and leaves the sleep it was in', () => {
      then(
        'the event is over with its verdict, and not with that sleep',
        async () => {
          // the dispatcher ends it by a signal, which may land just as it starts its sleep. here the rule ends it, each time
          const { none } = scene;
          const does =
            'sleep 0.5; for pid in $(cat /proc/$PPID/task/$PPID/children); do [ "$pid" = $$ ] || kill -KILL "$pid"; done';
          const said = await none.fire({
            rules: [none.ruleOfLine({ does, shell: null, timeoutSeconds: 20 })],
          });
          expect(said.code).toEqual(0);
          expect(said.wallMs).toBeLessThan(10_000);
        },
      );
    });
    when('[t4] this install has half a dispatcher', () => {
      then('it denies naught, and names the install', async () => {
        const { half } = scene;
        const said = await half.fire({
          rules: [half.ruleOfSkill({ name: 'say.hello', does: 'exit 2' })],
        });
        expect(said.code).toEqual(1);
        expect(asStable(half, said.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case11] a stop hook that is quarantined, beside a peer', () => {
    const trigg = 'hook://brain.onStop';
    const scene = useBeforeAll(async () => ({
      gated: await genSampleHookDispatch({ slug: 'dispatch-skip', files: {} }),
      none: await genSampleHookDispatch({
        slug: 'dispatch-skip-gone',
        files: {},
        instead: { 'mech.gate': null },
      }),
    }));
    afterAll(() => {
      for (const one of [scene.gated, scene.none]) one.teardown();
    });

    /** but for a `-p` clone, the stop would be refused by the notice of that quarantine */
    const stop = async (of: Scene, env: Record<string, string>) => {
      const event = 'Stop';
      const said = await of.fire({
        event,
        env: { RHACHET_CLONE_LEAF: '1', ...env },
        rules: [
          of.ruleOfSkill({ name: 'say.hello', does: 'echo hello', event }),
          of.ruleOfSkill({
            name: 'say.peer',
            does: 'echo peer >> "$RHACHET_MECH_DIR/heard"',
            event,
          }),
        ],
      });
      const heard = join(
        of.gitroot,
        '.agent/.cache/repo=.this/role=any/skill=say.peer/heard',
      );
      return { said, heard: getFileContentOrNull({ path: heard }) };
    };

    when('[t0] its marker is in the worktree', () => {
      then('one line says so, with a gate and with none', async () => {
        await quarantine(scene.gated, { trigg, at: 'tree' });
        const gated = await stop(scene.gated, {});
        const bare = await stop(scene.gated, { XDG_RUNTIME_DIR: '/nowhere' });
        expect(gated.said.code).toEqual(1);
        expect(gated.said.stderr).toEqual(
          `🪝 brain.hooks.dispatch skipped .agent/repo=.this/role=any/skills/say.hello.sh on ${trigg}, since it is quarantined · once its reason is gone, lift it with \`rhx roles mech quarantine del --skill ${HELLO} --trigg ${trigg} --mode apply\`\n`,
        );
        expect(bare.said).toMatchObject({
          code: 1,
          stderr: gated.said.stderr,
        });
        expect([gated.heard, bare.heard]).toEqual(['peer\n', 'peer\npeer\n']);
      });
    });
    when('[t1] its marker waits in ram, on a box with no gate', () => {
      then('it is skipped all the same, and its peer runs', async () => {
        expect((await stop(scene.none, {})).said.code).toEqual(0);
        await quarantine(scene.none, { trigg, at: 'unwritten' });
        const { said, heard } = await stop(scene.none, {});
        expect(said.code).toEqual(1);
        expect(said.stderr).toContain('say.hello.sh');
        expect(said.stderr).toContain(
          'since it is quarantined · once its reason is gone, lift it with',
        );
        expect(heard).toEqual('peer\npeer\n');
      });
    });
  });
});

/** each process that has the one of `root` as an ancestor, by the parent of each in /proc */
const getAllBelow = (root: number): number[] => {
  const parents = readdirSync('/proc')
    .filter((name) => /^\d+$/.test(name))
    .flatMap((name) => {
      const stat = getFileContentOrNull({ path: `/proc/${name}/stat` });
      if (!stat) return [];

      // `pid (comm) status ppid`: comm may have spaces and parens in it, so it is read past the last paren
      const parent = Number(
        stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1],
      );
      return Number.isNaN(parent) ? [] : [{ pid: Number(name), parent }];
    });
  const below = [root];
  for (const one of below)
    for (const { pid, parent } of parents)
      if (parent === one && !below.includes(pid)) below.push(pid);
  return below.slice(1);
};

/** each gate that is alive for this repo, by the worktree on its command line; or those of one skill alone */
const getAllGatesOf = (scene: Scene, skill?: string): number[] =>
  readdirSync('/proc')
    .filter((name) => /^\d+$/.test(name))
    .filter((pid) => {
      const words = (
        getFileContentOrNull({ path: `/proc/${pid}/cmdline` }) ?? ''
      ).split('\0');
      return (
        words[1] === 'join' &&
        words.includes(scene.gitroot) &&
        (skill === undefined || words.includes(skill))
      );
    })
    .flatMap((pid) => [Number(pid)]);
