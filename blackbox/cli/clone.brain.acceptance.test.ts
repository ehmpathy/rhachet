import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';
import { getUuid } from 'uuid-fns';

import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  enrollCloneAndWaitReady,
  pollForCloneListState,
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
 * .what = poll `rhx clone get` until the stub's reply to `message` appears, or give up
 * .why = the stub answers any non-poke input with `got:<message>`; a match proves the
 *   swap reached the brain, and its absence proves the guard held it back
 */
const pollForGot = async (input: {
  address: string;
  message: string;
  dir: string;
  env: Record<string, string | undefined>;
  tries: number;
}): Promise<{ landed: boolean; stdout: string }> => {
  // .note = deliberate mutation — a bounded poll counter local to this loop
  for (let attempt = 0; attempt < input.tries; attempt++) {
    // async, never sync: the clone's pty is live (rule.forbid.sync-invoke-while-a-pty-is-live)
    const got = await invokeRhachetCliBinaryAsync({
      args: ['clone', 'get', input.address, '--tail', '10'],
      cwd: input.dir,
      env: input.env,
      logOnError: false,
    });
    if (got.stdout.includes(`got:${input.message}`))
      return { landed: true, stdout: got.stdout };
    if (attempt === input.tries - 1)
      return { landed: false, stdout: got.stdout };
    await new Promise((r) => setTimeout(r, 100));
  }
  return { landed: false, stdout: '' };
};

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
      then('the tree is locked (visual spot-check)', () => {
        expect(
          asSnapshotSafe(set.stdout).split(choicePinned).join('<choice>'),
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
        const got = await pollForGot({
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
      then('a second unpin is a no-op success', async () => {
        const again = await invokeRhachetCliBinaryAsync({
          args: ['clone', 'brain', 'unpin', '--clone', '@:seat'],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
        });
        expect(again.status).toEqual(0);
        expect(again.stdout).toContain('no pin on @:seat');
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
        const got = await pollForGot({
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

      // re-enroll the slug: a dead seat is rebound to a fresh serial
      const second = await enrollCloneAndWaitReady({ dir, env, as: '@:seat' });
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
        },
      );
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
    });
  });
});
