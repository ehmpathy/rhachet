import { MalfunctionError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';
import { getUuid } from 'uuid-fns';

import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';
import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { genActorBootSpawned } from '@src/domain.operations/boot/genActorBootSpawned';
import { setActorBootDrifts } from '@src/domain.operations/boot/setActorBootDrifts';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setCloneBootDriftNoticeForStop } from './setCloneBootDriftNoticeForStop';
import { setCloneBootSpawnedResumed } from './setCloneBootSpawnedResumed';

/** a boot of one brief, as a clone spawned on it */
const BOOT_V1 =
  '<brief.say path="surf.md">\npaddle out at dawn\n</brief.say>\n';

/** the same boot, plus one long brief: past the notice threshold */
const BOOT_V2 = [
  BOOT_V1,
  '<brief.say path="tides.md">',
  ...Array.from({ length: 240 }, (_, index) => `tide line ${index}`),
  '</brief.say>',
  '',
].join('\n');

/** the boot moved again after the clone was told: one more brief, so a new drift */
const BOOT_V3 = [
  BOOT_V2,
  '<brief.say path="swell.md">',
  'read the swell before you paddle',
  '</brief.say>',
  '',
].join('\n');

/**
 * .what = a clone spawned on v1, with its boot moved to `boot` and the drift swept
 * .note = `boot` null leaves the clone on the boot it spawned on
 */
const genCloneDrifted = async (input: {
  slug: string;
  boot: string | null;
}) => {
  const seeded = await genSampleCloneOndisk({
    repoPath: genTempDir({ slug: `drift-stop-${input.slug}`, git: true }),
    serial: getUuid(),
    slug: input.slug,
  });
  const brainDir = getBrainOndiskDir({ actorDir: seeded.actorDir });
  mkdirSync(brainDir, { recursive: true });
  writeFileSync(join(brainDir, 'boot.md'), BOOT_V1);
  genActorBootSpawned({ actorDir: seeded.actorDir, serial: seeded.serial });
  const sweep = (boot: string) => {
    writeFileSync(join(brainDir, 'boot.md'), boot);
    setActorBootDrifts({
      actorDir: seeded.actorDir,
      bootMdPathCurrent: join(brainDir, 'boot.md'),
    });
  };
  if (input.boot !== null) sweep(input.boot);
  return { ...seeded, sweep };
};

describe('setCloneBootDriftNoticeForStop', () => {
  given('[case1] a clone whose boot drifted past the threshold', () => {
    when(
      '[t0] its stop is checked twice, then the boot moves and twice more',
      () => {
        const result = useBeforeAll(async () => {
          const scene = await genCloneDrifted({
            slug: 'reviewer',
            boot: BOOT_V2,
          });
          const check = () =>
            setCloneBootDriftNoticeForStop({
              cwd: scene.repoPath,
              serial: scene.serial,
            });
          const toldFirst = check();
          const silentFirst = check();
          scene.sweep(BOOT_V3);
          const toldSecond = check();
          const silentSecond = check();
          return { toldFirst, silentFirst, toldSecond, silentSecond };
        });

        then('the first stop is told, with a respawn as its one cure', () => {
          const text = result.toldFirst!.lines.join('\n');
          expect(text).toContain('1 block drifted since this clone spawned');
          expect(text).toContain(
            'respawn: exit this session, then spawn a fresh clone',
          );
          expect(text).not.toContain('/compact');
          expect(text).not.toContain('loaded');
        });

        then('the second stop is silent: the drift is told once', () => {
          expect(result.silentFirst).toBeNull();
        });

        then('a new drift is told again, then silent', () => {
          expect(result.toldSecond!.lines.join('\n')).toContain(
            '2 blocks drifted since this clone spawned (2 added)',
          );
          expect(result.silentSecond).toBeNull();
        });

        then('the notice matches snapshot', () => {
          expect(
            result.toldFirst!.lines.join('\n').replace(/@:\w+/g, '@:$CLONE'),
          ).toMatchSnapshot();
        });
      },
    );
  });

  given('[case2] clones that owe no notice', () => {
    when('[t0] each one is checked at its stop', () => {
      const result = useBeforeAll(async () => {
        const fresh = await genCloneDrifted({ slug: 'fresh', boot: null });
        const small = await genCloneDrifted({
          slug: 'small',
          boot: BOOT_V1.replace('dawn', 'dusk'),
        });
        const legacy = await genSampleCloneOndisk({
          repoPath: genTempDir({ slug: 'drift-stop-legacy', git: true }),
          serial: getUuid(),
          slug: 'old',
        });
        const resumed = await genSampleCloneOndisk({
          repoPath: genTempDir({ slug: 'drift-stop-resumed', git: true }),
          serial: getUuid(),
          slug: 'back',
        });
        setCloneBootSpawnedResumed({ cloneDir: resumed.cloneDir });
        const check = (clone: { repoPath: string; serial: string }) =>
          setCloneBootDriftNoticeForStop({
            cwd: clone.repoPath,
            serial: clone.serial,
          });
        return {
          fresh: check(fresh),
          small: check(small),
          legacy: check(legacy),
          resumed: check(resumed),
          noClone: setCloneBootDriftNoticeForStop({
            cwd: fresh.repoPath,
            serial: null,
          }),
        };
      });

      then('a clone on the current boot owes none', () => {
        expect(result.fresh).toBeNull();
      });

      then('a drift under the threshold owes none', () => {
        expect(result.small).toBeNull();
      });

      then('a clone from before boot drift owes none', () => {
        expect(result.legacy).toBeNull();
      });

      then('a resumed clone owes none: it takes no drift', () => {
        expect(result.resumed).toBeNull();
      });

      then('a process that is no clone owes none', () => {
        expect(result.noClone).toBeNull();
      });
    });
  });

  given('[case3] checks that fault', () => {
    when('[t0] the serial names no clone on disk', () => {
      const result = useBeforeAll(async () => {
        const scene = await genCloneDrifted({ slug: 'ghost', boot: null });
        return {
          error: await getError(async () =>
            setCloneBootDriftNoticeForStop({
              cwd: scene.repoPath,
              serial: getUuid(),
            }),
          ),
        };
      });

      then('it is a malfunction, which never blocks a stop', () => {
        expect(result.error).toBeInstanceOf(MalfunctionError);
        expect(result.error.message).toContain('names no on-disk clone');
      });
    });

    when('[t1] the told latch cannot be read', () => {
      const result = useBeforeAll(async () => {
        const scene = await genCloneDrifted({ slug: 'latched', boot: BOOT_V2 });
        mkdirSync(join(scene.cloneDir, 'boot.drift.told'));
        return {
          error: await getError(async () =>
            setCloneBootDriftNoticeForStop({
              cwd: scene.repoPath,
              serial: scene.serial,
            }),
          ),
        };
      });

      then('it is a malfunction that names the latch', () => {
        expect(result.error).toBeInstanceOf(MalfunctionError);
        expect(result.error.message).toContain(
          'a boot drift file could not be read',
        );
        expect(JSON.stringify(result.error)).toContain('boot.drift.told');
      });
    });
  });
});
