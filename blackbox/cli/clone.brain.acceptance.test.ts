import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';
import { getUuid } from 'uuid-fns';

import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  asCloneSayHeadSnapshotSafe,
  enrollCloneAndWaitReady,
  pollForCloneListState,
  pollForStubGot,
  setupEnrollFixture,
  setupRichStubBrainPath,
} from '@/blackbox/.test/infra/enrollCloneHarness';
import {
  asSnapshotSafe,
  invokeRhachetCliBinaryAsync,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

/**
 * .what = the clone env-var keys, each unset, so a child reads as "outside a clone"
 * .why = the harness merges process.env; a test run by a clone must not leak its identity
 */
const CLONE_ENV_UNSET: Record<string, undefined> = {
  [CLONE_ENV_KEYS.serial]: undefined,
  [CLONE_ENV_KEYS.socket]: undefined,
};

/**
 * .what = mask the bytes of a `clone brain` output that differ per run
 * .why = each run mints its own choice tokens and pin times; the mask leaves the shape a
 *   human reads, so a snapshot locks it
 */
const asBrainSnapSafe = (input: {
  text: string;
  swaps: Record<string, string>;
}): string =>
  Object.entries(input.swaps)
    .reduce(
      (text, [from, to]) => text.split(from).join(to),
      asSnapshotSafe(input.text),
    )
    .replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, '<since>')
    // the say verdict (released or enqueued) races the pty's pace, so only its line is masked
    .replace(/^(\s*├─ said = ).*$/gm, '$1<said>');

/**
 * .what = the say verdicts a `clone brain set` may render
 * .why = the stub takes the `/model` line at its own pace, so either verdict is a success
 */
const SAID_LINE_ALLOWED = /said = (released|enqueued, the client takes it at submit)/;

/**
 * .what = the pin lifecycle against a REAL clone: pin set, swap refused, unpin, swap allowed
 * .why = the wish's done-when names exactly this journey; a stub brain behind a real pty
 *   proves the guard sits on the say path, before any byte reaches the brain
 */
describe('rhx clone brain (acceptance)', () => {
  given('[case1] a live named clone, @:seat', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'clone-brain' });
      const configDir = genTempDir({ slug: 'clone-brain-cfg' });
      setupEnrollFixture({ dir });
      const stubPath = setupRichStubBrainPath({ dir });
      const env = {
        ...CLONE_ENV_UNSET,
        PATH: stubPath,
        CLAUDE_CONFIG_DIR: configDir,
      };
      const { bg, serial } = await enrollCloneAndWaitReady({
        dir,
        env,
        as: '@:seat',
      });
      return { dir, env, bg, serial };
    });
    afterAll(async () => {
      await scene.bg.kill();
    });

    // a unique choice per run, so a match can only be this run's swap
    const choicePinned = `opus-${getUuid().slice(0, 8)}`;
    const choiceSwap = `haiku-${getUuid().slice(0, 8)}`;

    when('[t0] the clone has no pin yet', () => {
      const got = useThen('`clone brain get` is read', async () =>
        invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'get', '--clone', '@:seat'],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        }),
      );
      then('it reports no pin', () => {
        expect(got.status).toEqual(0);
        expect(got.stdout).toContain('pin = none');
      });
      then('the tree is locked (visual spot-check)', () => {
        expect(asSnapshotSafe(got.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] `clone brain set <choice> --pin` runs', () => {
      const set = useThen('the set runs', async () =>
        invokeRhachetCliBinaryAsync({
          args: [
            'clone',
            'brain',
            'set',
            choicePinned,
            '--pin',
            '--clone',
            '@:seat',
          ],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        }),
      );
      then('it exits 0 and reports the pin held', () => {
        expect(set.status).toEqual(0);
        expect(set.stdout).toContain(`choice = ${choicePinned}`);
        expect(set.stdout).toContain('pin = held');
        expect(set.stdout).toContain('rhx clone brain unpin --clone @:seat');
      });
      then('the pin file is recorded under the clone dir', () => {
        const clonesDir = join(
          scene.dir,
          '.agent/.actors/actor.via.repo=ambient/clones',
        );
        expect(
          existsSync(
            join(clonesDir, `serial=${scene.serial}`, 'brain.pin.json'),
          ),
        ).toBe(true);
        expect(readdirSync(clonesDir)).toContain(`serial=${scene.serial}`);
      });
      then('the say verdict is a success, at whatever pace the stub took it', () => {
        expect(set.stdout).toMatch(SAID_LINE_ALLOWED);
      });
      then('the tree is locked (visual spot-check)', () => {
        expect(
          asBrainSnapSafe({
            text: set.stdout,
            swaps: { [choicePinned]: '<choice>' },
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t1b] the same choice is pinned again', () => {
      const set = useThen('the set runs', async () =>
        invokeRhachetCliBinaryAsync({
          args: [
            'clone',
            'brain',
            'set',
            choicePinned,
            '--pin',
            '--clone',
            '@:seat',
          ],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        }),
      );
      then('it exits 0 and reports the pin unchanged', () => {
        expect(set.status).toEqual(0);
        expect(set.stdout).toContain('pin = held, unchanged since');
        expect(set.stdout).toMatch(SAID_LINE_ALLOWED);
      });
      then('the tree is locked (visual spot-check)', () => {
        expect(
          asBrainSnapSafe({
            text: set.stdout,
            swaps: { [choicePinned]: '<choice>' },
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t2] `clone brain get --output json` reads the pin', () => {
      const got = useThen('the get runs', async () =>
        invokeRhachetCliBinaryAsync({
          args: [
            'clone',
            'brain',
            'get',
            '--clone',
            '@:seat',
            '--output',
            'json',
          ],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        }),
      );
      then('it returns the pinned choice, its time, and its author', () => {
        expect(got.status).toEqual(0);
        const parsed = JSON.parse(got.stdout) as {
          choice: string | null;
          pin: { choice: string; since: string; by: string } | null;
        };
        expect(parsed.choice).toEqual(choicePinned);
        expect(parsed.pin?.choice).toEqual(choicePinned);
        expect(parsed.pin?.by).toEqual('human');
        expect(parsed.pin?.since).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      });
      then('the json document is locked', () => {
        expect(
          asBrainSnapSafe({
            text: got.stdout,
            swaps: { [choicePinned]: '<choice>' },
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t2b] `clone brain get` reads the pin as a tree', () => {
      const got = useThen('the get runs', async () =>
        invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'get', '--clone', '@:seat'],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        }),
      );
      then('the tree names the choice, its time, and its author', () => {
        expect(got.status).toEqual(0);
        expect(got.stdout).toContain(
          `choice = ${choicePinned}, as last set via rhx`,
        );
        expect(got.stdout).toContain('by = human');
      });
      then('the tree is locked (visual spot-check)', () => {
        expect(
          asBrainSnapSafe({
            text: got.stdout,
            swaps: { [choicePinned]: '<choice>' },
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t3] a `clone say /model <other>` aims at the pinned clone', () => {
      const message = `/model ${choiceSwap}`;
      const said = useThen('the swap is said', async () =>
        invokeRhachetCliBinaryAsync({
          args: ['clone', 'say', '@:seat', '--what', message],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        }),
      );
      then('it exits 2 with a ConstraintError that names the pin', () => {
        expect(said.status).toEqual(2);
        expect(said.stderr).toContain('ConstraintError');
        expect(said.stderr).toContain(`pinned to '${choicePinned}'`);
      });
      then('the error names how to lift the pin', () => {
        expect(said.stderr).toContain('rhx clone brain unpin --clone @:seat');
      });
      then('the swap never reached the brain', async () => {
        const got = await pollForStubGot({
          address: '@:seat',
          message,
          dir: scene.dir,
          env: scene.env,
          tries: 10,
        });
        expect(got.landed).toBe(false);
      });
      then('the refusal is locked (visual spot-check)', () => {
        expect(
          asSnapshotSafe(said.stderr)
            .split(choicePinned)
            .join('<choice>')
            .split(choiceSwap)
            .join('<swap>')
            .replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, '<since>'),
        ).toMatchSnapshot();
      });
    });

    when('[t3b] each other form of a swap aims at the pinned clone', () => {
      const forms = useThen('the four forms are said', async () => {
        const say = (input: {
          what: string;
          extra?: string[];
          env?: Record<string, string | undefined>;
        }) =>
          invokeRhachetCliBinaryAsync({
            args: [
              'clone',
              'say',
              '@:seat',
              '--what',
              input.what,
              ...(input.extra ?? []),
            ],
            cwd: scene.dir,
            env: input.env ?? scene.env,
            logOnError: false,
          });
        // the clone itself, as a hook or its own route would send it
        const fromSelf = await say({
          what: `/model ${choiceSwap}`,
          env: { ...scene.env, [CLONE_ENV_KEYS.serial]: scene.serial },
        });
        // the bare picker, which also sets the brain
        const bare = await say({ what: '/model' });
        // a space ahead of the slash
        const spaced = await say({ what: `  /model ${choiceSwap}` });
        // the machine channel a supervisor parses
        const asJson = await say({
          what: `/model ${choiceSwap}`,
          extra: ['--output', 'json'],
        });
        return { fromSelf, bare, spaced, asJson };
      });
      then('a swap the clone sends to itself is refused, exit 2', () => {
        expect(forms.fromSelf.status).toEqual(2);
        expect(forms.fromSelf.stderr).toContain(`pinned to '${choicePinned}'`);
      });
      then('the bare picker is refused, exit 2', () => {
        expect(forms.bare.status).toEqual(2);
        expect(forms.bare.stderr).toContain(`pinned to '${choicePinned}'`);
      });
      then('a swap led by spaces is refused, exit 2', () => {
        expect(forms.spaced.status).toEqual(2);
        expect(forms.spaced.stderr).toContain(`pinned to '${choicePinned}'`);
      });
      then('the json refusal carries the pin and the lift hint', () => {
        expect(forms.asJson.status).toEqual(2);
        const parsed = JSON.parse(forms.asJson.stderr) as {
          class?: string;
          metadata?: { pin?: { choice: string; by: string } };
          hint?: string;
        };
        expect(parsed.class).toEqual('ConstraintError');
        expect(parsed.metadata?.pin?.choice).toEqual(choicePinned);
        expect(parsed.metadata?.pin?.by).toEqual('human');
        expect(parsed.hint).toContain('rhx clone brain unpin --clone @:');
      });
      then('the json refusal is locked (visual spot-check)', () => {
        expect(
          asBrainSnapSafe({
            text: forms.asJson.stderr,
            swaps: { [choicePinned]: '<choice>', [choiceSwap]: '<swap>' },
          }),
        ).toMatchSnapshot();
      });
    });

    when(
      '[t4] a `clone brain set <other>` without --pin aims at the pinned clone',
      () => {
        const set = useThen('the set runs', async () =>
          invokeRhachetCliBinaryAsync({
            args: ['clone', 'brain', 'set', choiceSwap, '--clone', '@:seat'],
            cwd: scene.dir,
            env: scene.env,
            logOnError: false,
          }),
        );
        then('it exits 2, refused like any other swap', () => {
          expect(set.status).toEqual(2);
          expect(set.stderr).toContain(`pinned to '${choicePinned}'`);
        });
        then('the hint names the one-step re-pin with the set', () => {
          expect(set.stderr).toContain(
            `rhx clone brain set '${choiceSwap}' --pin --clone @:seat`,
          );
        });
        then('the refusal is locked (visual spot-check)', () => {
          expect(
            asBrainSnapSafe({
              text: set.stderr,
              swaps: { [choicePinned]: '<choice>', [choiceSwap]: '<swap>' },
            }),
          ).toMatchSnapshot();
        });
        then('the json refusal carries the pin and the re-pin hint, and is locked', async () => {
          const asJson = await invokeRhachetCliBinaryAsync({
            args: [
              'clone',
              'brain',
              'set',
              choiceSwap,
              '--clone',
              '@:seat',
              '--output',
              'json',
            ],
            cwd: scene.dir,
            env: scene.env,
            logOnError: false,
          });
          expect(asJson.status).toEqual(2);
          const parsed = JSON.parse(asJson.stderr) as {
            class?: string;
            metadata?: { pin?: { choice: string; by: string } };
            hint?: string;
          };
          expect(parsed.class).toEqual('ConstraintError');
          expect(parsed.metadata?.pin?.choice).toEqual(choicePinned);
          expect(parsed.hint).toContain(
            `rhx clone brain set '${choiceSwap}' --pin --clone @:seat`,
          );
          expect(
            asBrainSnapSafe({
              text: asJson.stderr,
              swaps: { [choicePinned]: '<choice>', [choiceSwap]: '<swap>' },
            }),
          ).toMatchSnapshot();
        });
      },
    );

    when(
      '[t4b] a `clone brain set <same>` without --pin aims at the pinned clone',
      () => {
        const set = useThen('the set runs', async () =>
          invokeRhachetCliBinaryAsync({
            args: ['clone', 'brain', 'set', choicePinned, '--clone', '@:seat'],
            cwd: scene.dir,
            env: scene.env,
            logOnError: false,
          }),
        );
        then('it exits 2 too: a set without --pin never passes a pin', () => {
          expect(set.status).toEqual(2);
          expect(set.stderr).toContain(`pinned to '${choicePinned}'`);
        });
        then('the refusal is locked (visual spot-check)', () => {
          expect(
            asBrainSnapSafe({
              text: set.stderr,
              swaps: { [choicePinned]: '<choice>' },
            }),
          ).toMatchSnapshot();
        });
      },
    );

    when('[t5] a non-model say aims at the pinned clone', () => {
      const said = useThen('a plain message is said', async () =>
        invokeRhachetCliBinaryAsync({
          args: ['clone', 'say', '@:seat', '--what', `hello ${getUuid()}`],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        }),
      );
      then('it passes the guard (exit 0)', () => {
        expect(said.status).toEqual(0);
      });
    });

    when('[t6] `clone brain unpin` lifts the pin', () => {
      const unpinned = useThen('the unpin runs', async () =>
        invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'unpin', '--clone', '@:seat'],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        }),
      );
      then('it exits 0 and reports the pin lifted', () => {
        expect(unpinned.status).toEqual(0);
        expect(unpinned.stdout).toContain('pin lifted on @:seat');
      });
      then('the tree is locked (visual spot-check)', () => {
        expect(
          asBrainSnapSafe({
            text: unpinned.stdout,
            swaps: { [choicePinned]: '<choice>' },
          }),
        ).toMatchSnapshot();
      });
      then('a second unpin is a no-op success', async () => {
        const again = await invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'unpin', '--clone', '@:seat'],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        });
        expect(again.status).toEqual(0);
        expect(again.stdout).toContain('no pin on @:seat');
        expect(asSnapshotSafe(again.stdout)).toMatchSnapshot();
      });
    });

    when('[t7] the same swap is said after the unpin', () => {
      const message = `/model ${choiceSwap}`;
      const roundtrip = useThen('the swap is said and read back', async () => {
        const said = await invokeRhachetCliBinaryAsync({
          args: ['clone', 'say', '@:seat', '--what', message],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        });
        const got = await pollForStubGot({
          address: '@:seat',
          message,
          dir: scene.dir,
          env: scene.env,
          tries: 50,
        });
        return { said, got };
      });
      then('the say is allowed (exit 0)', () => {
        expect(roundtrip.said.status).toEqual(0);
      });
      then('the swap reached the brain', () => {
        expect(roundtrip.got.landed).toBe(true);
      });
      then('the say head is locked (visual spot-check)', () => {
        // only the head: the verdict and its detail race the pty's pace
        expect(
          asCloneSayHeadSnapshotSafe({ stdout: roundtrip.said.stdout }),
        ).toMatchSnapshot();
      });
    });

    when('[t8] each verb answers in `--output json`', () => {
      const docs = useThen('set, unpin, unpin again, and get run as json', async () => {
        const run = (args: string[]) =>
          invokeRhachetCliBinaryAsync({
            args: [...args, '--output', 'json'],
            cwd: scene.dir,
            env: scene.env,
            logOnError: false,
          });
        const set = await run([
          'clone',
          'brain',
          'set',
          choicePinned,
          '--pin',
          '--clone',
          '@:seat',
        ]);
        const unpin = await run(['clone', 'brain', 'unpin', '--clone', '@:seat']);
        const unpinAgain = await run([
          'clone',
          'brain',
          'unpin',
          '--clone',
          '@:seat',
        ]);
        const getUnpinned = await run([
          'clone',
          'brain',
          'get',
          '--clone',
          '@:seat',
        ]);
        return { set, unpin, unpinAgain, getUnpinned };
      });
      then('`set --output json` carries the clone, the choice, the say, and the pin', () => {
        expect(docs.set.status).toEqual(0);
        const parsed = JSON.parse(docs.set.stdout) as {
          clone: { serial: string; slug: string | null };
          choice: string;
          said: { verdict: string };
          pin: { choice: string; by: string } | null;
        };
        expect(parsed.clone).toEqual({ serial: scene.serial, slug: 'seat' });
        expect(parsed.choice).toEqual(choicePinned);
        expect(['enqueued', 'released']).toContain(parsed.said.verdict);
        expect(parsed.pin?.choice).toEqual(choicePinned);
        expect(parsed.pin?.by).toEqual('human');
      });
      then('`unpin --output json` names the pin it lifted', () => {
        expect(docs.unpin.status).toEqual(0);
        const parsed = JSON.parse(docs.unpin.stdout) as {
          lifted: { choice: string } | null;
          cleared: string;
          liftedBy: string;
          liftedBySelf: boolean;
        };
        expect(parsed.lifted?.choice).toEqual(choicePinned);
        expect(parsed.cleared).toEqual('pinned');
        expect(parsed.liftedBy).toEqual('human');
        expect(parsed.liftedBySelf).toEqual(false);
      });
      then('a second `unpin --output json` lifts naught', () => {
        expect(docs.unpinAgain.status).toEqual(0);
        const parsed = JSON.parse(docs.unpinAgain.stdout) as {
          lifted: unknown;
          cleared: string;
        };
        expect(parsed.lifted).toBeNull();
        expect(parsed.cleared).toEqual('absent');
      });
      then('`get --output json` on an unpinned clone reads null choice and pin', () => {
        expect(docs.getUnpinned.status).toEqual(0);
        const parsed = JSON.parse(docs.getUnpinned.stdout) as {
          choice: unknown;
          pin: unknown;
        };
        expect(parsed.choice).toBeNull();
        expect(parsed.pin).toBeNull();
      });
      then('every json document is locked', () => {
        const swaps = { [choicePinned]: '<choice>' };
        // the say record's probe fields vary with the pty's pace, so its verdict is
        //   asserted above and its value is masked here
        const setDoc = JSON.stringify(
          { ...JSON.parse(docs.set.stdout), said: '<said>' },
          null,
          2,
        );
        expect({
          set: asBrainSnapSafe({ text: setDoc, swaps }),
          unpin: asBrainSnapSafe({ text: docs.unpin.stdout, swaps }),
          unpinAgain: asBrainSnapSafe({ text: docs.unpinAgain.stdout, swaps }),
          getUnpinned: asBrainSnapSafe({ text: docs.getUnpinned.stdout, swaps }),
        }).toMatchSnapshot();
      });
    });

    when('[t9] the verbs run inside the clone, with no --clone', () => {
      const self = useThen('set, get, and unpin run as the clone itself', async () => {
        const envSelf = { ...scene.env, [CLONE_ENV_KEYS.serial]: scene.serial };
        const run = (args: string[]) =>
          invokeRhachetCliBinaryAsync({
            args,
            cwd: scene.dir,
            env: envSelf,
            logOnError: false,
          });
        const set = await run(['clone', 'brain', 'set', choicePinned, '--pin']);
        const got = await run(['clone', 'brain', 'get', '--output', 'json']);
        const unpin = await run(['clone', 'brain', 'unpin']);
        return { set, got, unpin };
      });
      then('the set targets the caller own clone and exits 0', () => {
        expect(self.set.status).toEqual(0);
        expect(self.set.stdout).toContain('brain set on @:seat');
      });
      then('the pin records the caller clone as its author, not `human`', () => {
        expect(self.got.status).toEqual(0);
        const parsed = JSON.parse(self.got.stdout) as {
          pin: { by: string } | null;
        };
        expect(parsed.pin?.by).toEqual('@:seat');
      });
      then('the unpin lifts the caller own pin', () => {
        expect(self.unpin.status).toEqual(0);
        expect(self.unpin.stdout).toContain('pin lifted on @:seat');
      });
      then('the self-lift names the clone as its lifter, with a caution', () => {
        expect(self.unpin.stdout).toContain('└─ by = @:seat');
        expect(self.unpin.stdout).toContain(
          '🟡 the pinned clone lifted its own pin, so its next swap meets no pin',
        );
      });
      then('the three outputs are locked (visual spot-check)', () => {
        const swaps = { [choicePinned]: '<choice>' };
        expect(self.set.stdout).toMatch(SAID_LINE_ALLOWED);
        expect(asBrainSnapSafe({ text: self.set.stdout, swaps })).toMatchSnapshot();
        expect(asBrainSnapSafe({ text: self.got.stdout, swaps })).toMatchSnapshot();
        expect(
          asBrainSnapSafe({ text: self.unpin.stdout, swaps }),
        ).toMatchSnapshot();
      });
    });

    when('[t10] the pin file is corrupt', () => {
      const journey = useThen('get, then unpin, then get run over it', async () => {
        writeFileSync(
          join(
            scene.dir,
            '.agent/.actors/actor.via.repo=ambient/clones',
            `serial=${scene.serial}`,
            'brain.pin.json',
          ),
          '{oops',
        );
        const run = (args: string[]) =>
          invokeRhachetCliBinaryAsync({
            args,
            cwd: scene.dir,
            env: scene.env,
            logOnError: false,
          });
        const getCorrupt = await run(['clone', 'brain', 'get', '--clone', '@:seat']);
        const unpin = await run(['clone', 'brain', 'unpin', '--clone', '@:seat']);
        const getAfter = await run(['clone', 'brain', 'get', '--clone', '@:seat']);
        return { getCorrupt, unpin, getAfter };
      });
      then('a read fails loud with the MalfunctionError, never reads as unpinned', () => {
        expect(journey.getCorrupt.status).toEqual(1);
        expect(journey.getCorrupt.stderr).toContain('MalfunctionError');
        expect(journey.getCorrupt.stderr).toContain('is corrupt: bad json');
        expect(journey.getCorrupt.stderr).toContain(
          'rhx clone brain unpin --clone @:seat',
        );
      });
      then('the read refusal is locked (visual spot-check)', () => {
        expect(
          asBrainSnapSafe({ text: journey.getCorrupt.stderr, swaps: {} }),
        ).toMatchSnapshot();
      });
      then('the unpin the hint names clears the corrupt record', () => {
        expect(journey.unpin.status).toEqual(0);
        expect(journey.unpin.stdout).toContain(
          'the record was corrupt, bad json, and is cleared',
        );
        expect(asSnapshotSafe(journey.unpin.stdout)).toMatchSnapshot();
      });
      then('the seat then reads unpinned', () => {
        expect(journey.getAfter.status).toEqual(0);
        expect(journey.getAfter.stdout).toContain('pin = none');
      });
    });

    when('[t11] a set with no --pin, then a pin, then a move', () => {
      const choiceFirst = `sonnet-${getUuid().slice(0, 8)}`;
      const choiceMoved = `fable-${getUuid().slice(0, 8)}`;
      const journey = useThen('the three sets run in order', async () => {
        const run = (args: string[]) =>
          invokeRhachetCliBinaryAsync({
            args,
            cwd: scene.dir,
            env: scene.env,
            logOnError: false,
          });
        const setBare = await run([
          'clone',
          'brain',
          'set',
          choiceFirst,
          '--clone',
          '@:seat',
        ]);
        const getBare = await run(['clone', 'brain', 'get', '--clone', '@:seat']);
        const setPinned = await run([
          'clone',
          'brain',
          'set',
          choiceFirst,
          '--pin',
          '--clone',
          '@:seat',
        ]);
        const setMoved = await run([
          'clone',
          'brain',
          'set',
          choiceMoved,
          '--pin',
          '--clone',
          '@:seat',
        ]);
        const got = await run([
          'clone',
          'brain',
          'get',
          '--clone',
          '@:seat',
          '--output',
          'json',
        ]);
        await run(['clone', 'brain', 'unpin', '--clone', '@:seat']);
        return { setBare, getBare, setPinned, setMoved, got };
      });
      const swaps = (): Record<string, string> => ({
        [choiceFirst]: '<choice-first>',
        [choiceMoved]: '<choice-moved>',
      });
      then('a set with no --pin on an unpinned seat writes no pin', () => {
        expect(journey.setBare.status).toEqual(0);
        expect(journey.setBare.stdout).toContain('pin = none');
        expect(
          asBrainSnapSafe({ text: journey.setBare.stdout, swaps: swaps() }),
        ).toMatchSnapshot();
      });
      then('a get after the bare set says only a pin records the choice', () => {
        expect(journey.getBare.status).toEqual(0);
        expect(journey.getBare.stdout).toContain(
          'choice = unrecorded, since only a pin records it',
        );
        expect(
          asBrainSnapSafe({ text: journey.getBare.stdout, swaps: swaps() }),
        ).toMatchSnapshot();
      });
      then('a --pin then writes the first pin', () => {
        expect(journey.setPinned.status).toEqual(0);
        expect(journey.setPinned.stdout).toContain(
          'pin = held',
        );
      });
      then('a --pin to another choice moves the pin, and names the prior', () => {
        expect(journey.setMoved.status).toEqual(0);
        expect(journey.setMoved.stdout).toContain(
          `pin = moved, from ${choiceFirst}`,
        );
        expect(
          asBrainSnapSafe({ text: journey.setMoved.stdout, swaps: swaps() }),
        ).toMatchSnapshot();
      });
      then('the seat reads the moved pin', () => {
        expect(journey.got.status).toEqual(0);
        const parsed = JSON.parse(journey.got.stdout) as {
          pin: { choice: string } | null;
        };
        expect(parsed.pin?.choice).toEqual(choiceMoved);
      });
    });
  });

  given('[case2] a pinned @:seat whose clone died, then re-enrolled', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'clone-brain-rebind' });
      const configDir = genTempDir({ slug: 'clone-brain-rebind-cfg' });
      setupEnrollFixture({ dir });
      const stubPath = setupRichStubBrainPath({ dir });
      const env = {
        ...CLONE_ENV_UNSET,
        PATH: stubPath,
        CLAUDE_CONFIG_DIR: configDir,
      };

      // enroll and pin the first seat
      const first = await enrollCloneAndWaitReady({ dir, env, as: '@:seat' });
      const pinned = await invokeRhachetCliBinaryAsync({
        args: ['clone', 'brain', 'set', 'opus', '--pin', '--clone', '@:seat'],
        cwd: dir,
        env,
        logOnError: false,
      });

      // kill it, and wait until the list reads it DEAD
      await first.bg.kill();
      const listed = await pollForCloneListState({ wanted: 'DEAD', dir, env });

      // a pin on the dead seat is refused at reach, and writes no pin
      const pinnedWhileDead = await invokeRhachetCliBinaryAsync({
        args: ['clone', 'brain', 'set', 'haiku', '--pin', '--clone', '@:seat'],
        cwd: dir,
        env,
        logOnError: false,
      });
      const readWhileDead = await invokeRhachetCliBinaryAsync({
        args: [
          'clone',
          'brain',
          'get',
          '--clone',
          '@:seat',
          '--output',
          'json',
        ],
        cwd: dir,
        env,
        logOnError: false,
      });

      // re-enroll the slug: a dead seat is rebound to a fresh serial. json mode, so the
      //   machine handoff a supervisor reads is observed beside the human notice
      const second = await enrollCloneAndWaitReady({
        dir,
        env,
        as: '@:seat',
        extraArgs: ['--output', 'json'],
      });
      return {
        dir,
        env,
        first,
        pinned,
        listed,
        pinnedWhileDead,
        readWhileDead,
        second,
      };
    });
    afterAll(async () => {
      await scene.second.bg.kill();
    });

    when('[t0] a pin is set on the seat while it is DEAD', () => {
      then('it exits 2 at the reach check', () => {
        expect(scene.pinnedWhileDead.status).toEqual(2);
        expect(scene.pinnedWhileDead.stderr).toContain('ConstraintError');
        expect(scene.pinnedWhileDead.stderr).toContain('DEAD');
      });
      then('the reach refusal is locked (visual spot-check)', () => {
        expect(
          asBrainSnapSafe({ text: scene.pinnedWhileDead.stderr, swaps: {} }),
        ).toMatchSnapshot();
      });
      then('no pin is written: the dead seat still reads its prior pin', () => {
        // a file-only read answers for a dead seat too
        expect(scene.readWhileDead.status).toEqual(0);
        const parsed = JSON.parse(scene.readWhileDead.stdout) as {
          choice: string | null;
        };
        expect(parsed.choice).toEqual('opus');
      });
    });

    when('[t1] the re-enroll rebinds the slug', () => {
      then('the first seat was pinned and then read DEAD', () => {
        expect(scene.pinned.status).toEqual(0);
        expect(scene.listed.stdout).toContain('DEAD');
      });
      then('the rebound seat has a fresh serial', () => {
        expect(scene.second.serial).not.toEqual(scene.first.serial);
      });
      then(
        'enroll names the pin left behind and the re-pin command',
        async () => {
          const notice = await scene.second.bg.waitForOutput({
            pattern: /rhx clone brain set 'opus' --pin --clone @:seat/,
            timeoutMs: 5000,
          });
          expect(notice[0]).toContain('--pin --clone @:seat');

          // each line of the notice, not only its command
          const output = scene.second.bg.getOutput();
          expect(output).toContain(
            "🟡 @:seat was pinned to 'opus' on its prior serial; the rebound seat starts unpinned",
          );
          expect(output).toContain('└─ 💡 tip');
          expect(output).toContain(
            "└─ re-pin it with `rhx clone brain set 'opus' --pin --clone @:seat`",
          );
        },
      );
      then('the json handoff names the pin left behind, for a supervisor', async () => {
        const handoff = await scene.second.bg.waitForOutput({
          pattern: /\{"outcome":"rebound"[^\n]*\}/,
          timeoutMs: 5000,
        });
        const parsed = JSON.parse(handoff[0]) as {
          outcome: string;
          pinLeftBehind?: { choice: string };
        };
        expect(parsed.outcome).toEqual('rebound');
        expect(parsed.pinLeftBehind).toEqual({ choice: 'opus' });
      });
      then('the rebound seat starts unpinned', async () => {
        const got = await invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'get', '--clone', '@:seat'],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        });
        expect(got.status).toEqual(0);
        expect(got.stdout).toContain('pin = none');
      });
    });

    when('[t2] the dead prior seat is unpinned by its serial', () => {
      const unpinned = useThen('the unpin runs', async () =>
        invokeRhachetCliBinaryAsync({
          args: [
            'clone',
            'brain',
            'unpin',
            '--clone',
            `@:${scene.first.serial}`,
          ],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        }),
      );
      then('a dead seat is unpinned, since unpin reads only the file', () => {
        expect(unpinned.status).toEqual(0);
        expect(unpinned.stdout).toContain('pin lifted on @:');
        expect(unpinned.stdout).toContain('opus');
      });
      then('the tree is locked (visual spot-check)', () => {
        expect(
          asBrainSnapSafe({ text: unpinned.stdout, swaps: {} }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case2b] a socketless @:plain, alive but DEAF', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'clone-brain-deaf' });
      const configDir = genTempDir({ slug: 'clone-brain-deaf-cfg' });
      setupEnrollFixture({ dir });
      const stubPath = setupRichStubBrainPath({ dir });
      const env = {
        ...CLONE_ENV_UNSET,
        PATH: stubPath,
        CLAUDE_CONFIG_DIR: configDir,
      };
      const { bg } = await enrollCloneAndWaitReady({
        dir,
        env,
        as: '@:plain',
        extraArgs: ['--no-socket'],
      });
      const listed = await pollForCloneListState({ wanted: 'DEAF', dir, env });

      // a pin on a seat that cannot hear is refused at reach, and writes no pin
      const pinned = await invokeRhachetCliBinaryAsync({
        args: ['clone', 'brain', 'set', 'opus', '--pin', '--clone', '@:plain'],
        cwd: dir,
        env,
        logOnError: false,
      });
      const got = await invokeRhachetCliBinaryAsync({
        args: ['clone', 'brain', 'get', '--clone', '@:plain'],
        cwd: dir,
        env,
        logOnError: false,
      });
      return { bg, listed, pinned, got };
    });
    afterAll(async () => {
      await scene.bg.kill();
    });

    when('[t0] a pin is set on the DEAF seat', () => {
      then('the seat read DEAF before the set', () => {
        expect(scene.listed.stdout).toContain('DEAF');
      });
      then('it exits 2 at the reach check, and names DEAF', () => {
        expect(scene.pinned.status).toEqual(2);
        expect(scene.pinned.stderr).toContain('ConstraintError');
        expect(scene.pinned.stderr).toContain('DEAF');
      });
      then('the reach refusal is locked (visual spot-check)', () => {
        expect(
          asBrainSnapSafe({ text: scene.pinned.stderr, swaps: {} }),
        ).toMatchSnapshot();
      });
      then('no pin is written', () => {
        expect(scene.got.status).toEqual(0);
        expect(scene.got.stdout).toContain('pin = none');
      });
    });
  });

  given('[case3] a live clone whose input box holds a human draft', () => {
    // RHACHET_STUB_MODE=dirty → every say is withheld (exit 2), so a `set --pin` fails
    //   after it wrote the pin, and the pin it wrote must be gone
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'clone-brain-dirty' });
      const configDir = genTempDir({ slug: 'clone-brain-dirty-cfg' });
      setupEnrollFixture({ dir });
      const stubPath = setupRichStubBrainPath({ dir });
      const env = {
        ...CLONE_ENV_UNSET,
        PATH: stubPath,
        CLAUDE_CONFIG_DIR: configDir,
        RHACHET_STUB_MODE: 'dirty',
      };
      const { bg } = await enrollCloneAndWaitReady({ dir, env, as: '@:seat' });
      return { dir, env, bg };
    });
    afterAll(async () => {
      await scene.bg.kill();
    });

    when('[t0] `clone brain set <choice> --pin` meets a withheld say', () => {
      const set = useThen('the set runs', async () =>
        invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'set', 'opus', '--pin', '--clone', '@:seat'],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        }),
      );
      then("the say's own failure surfaces, exit 2", () => {
        expect(set.status).toEqual(2);
        expect(set.stderr).toContain('withheld');
      });
      then('the failure is locked (visual spot-check)', () => {
        expect(asBrainSnapSafe({ text: set.stderr, swaps: {} })).toMatchSnapshot();
      });
      then('the pin written before the say is removed', async () => {
        const got = await invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'get', '--clone', '@:seat'],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        });
        expect(got.status).toEqual(0);
        expect(got.stdout).toContain('pin = none');
      });
    });
  });

  given('[case4] a shell outside any clone, with no --clone', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'clone-brain-noaddr' });
      setupEnrollFixture({ dir });
      return { dir };
    });

    when('[t0] `clone brain get` runs with no address', () => {
      const got = useThen('the get runs', async () =>
        invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'get'],
          cwd: scene.dir,
          env: CLONE_ENV_UNSET,
          logOnError: false,
        }),
      );
      then('it exits 2 and names the --clone fix', () => {
        expect(got.status).toEqual(2);
        expect(got.stderr).toContain('not inside one');
        expect(got.stderr).toContain('--clone @:<slug|serial>');
      });
      then('the refusal is locked (visual spot-check)', () => {
        expect(asBrainSnapSafe({ text: got.stderr, swaps: {} })).toMatchSnapshot();
      });
    });

    when('[t1] `clone brain get` names a clone that does not exist', () => {
      const got = useThen('the get runs', async () =>
        invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'get', '--clone', '@:ghost'],
          cwd: scene.dir,
          env: CLONE_ENV_UNSET,
          logOnError: false,
        }),
      );
      then('it exits 2 and points at `clone list`', () => {
        expect(got.status).toEqual(2);
        expect(got.stderr).toContain("no clone answers to '@:ghost'");
        expect(got.stderr).toContain('rhx clone list');
      });
      then('the refusal is locked (visual spot-check)', () => {
        expect(asBrainSnapSafe({ text: got.stderr, swaps: {} })).toMatchSnapshot();
      });
    });

    when('[t2] `clone brain set` gets a choice with a line break', () => {
      const set = useThen('the set runs', async () =>
        invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'set', 'opus\nhello', '--clone', '@:ghost'],
          cwd: scene.dir,
          env: CLONE_ENV_UNSET,
          logOnError: false,
        }),
      );
      then('it exits 2 before any address is resolved', () => {
        expect(set.status).toEqual(2);
        expect(set.stderr).toContain('one token');
        expect(set.stderr).not.toContain('no clone answers');
      });
      then('the refusal is locked (visual spot-check)', () => {
        expect(asBrainSnapSafe({ text: set.stderr, swaps: {} })).toMatchSnapshot();
      });
    });

    when('[t3] `clone brain set` runs with no address', () => {
      const set = useThen('the set runs', async () =>
        invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'set', 'opus'],
          cwd: scene.dir,
          env: CLONE_ENV_UNSET,
          logOnError: false,
        }),
      );
      then('it exits 2 and names its own usage', () => {
        expect(set.status).toEqual(2);
        expect(set.stderr).toContain('not inside one');
        expect(set.stderr).toContain(
          'rhx clone brain set <choice> --clone @:<slug|serial>',
        );
      });
      then('the refusal is locked (visual spot-check)', () => {
        expect(asBrainSnapSafe({ text: set.stderr, swaps: {} })).toMatchSnapshot();
      });
    });

    when('[t4] `clone brain unpin` runs with no address', () => {
      const unpinned = useThen('the unpin runs', async () =>
        invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'unpin'],
          cwd: scene.dir,
          env: CLONE_ENV_UNSET,
          logOnError: false,
        }),
      );
      then('it exits 2 and names its own usage', () => {
        expect(unpinned.status).toEqual(2);
        expect(unpinned.stderr).toContain('not inside one');
        expect(unpinned.stderr).toContain('rhx clone brain unpin --clone');
      });
      then('the refusal is locked (visual spot-check)', () => {
        expect(
          asBrainSnapSafe({ text: unpinned.stderr, swaps: {} }),
        ).toMatchSnapshot();
      });
    });
  });
});
