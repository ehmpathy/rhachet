import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { getAllCloneSerialsWithBoot } from '@src/domain.operations/boot/getAllCloneSerialsWithBoot';
import { BRAIN_CLI_BOOT_FLAG } from '@src/domain.operations/enroll/asBrainCliSpawnArgs';

import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { genCloneBootForEnroll } from './genCloneBootForEnroll';
import { getCloneDir } from './getCloneDir';

const SERIAL = '0000aaaa-1111-2222-3333-444455556666';

describe('genCloneBootForEnroll', () => {
  given('[case1] a clone dir that takes no boot dir', () => {
    const scene = useBeforeAll(async () => {
      const actorDir = join(genTempDir({ slug: 'clone-boot-fault' }), 'actor');
      const brainDir = getBrainOndiskDir({ actorDir });
      mkdirSync(brainDir, { recursive: true });
      const bootMdPath = join(brainDir, 'boot.md');
      writeFileSync(bootMdPath, 'paddle out at dawn\n');
      const cloneDir = getCloneDir({ actorDir, serial: SERIAL });
      mkdirSync(cloneDir, { recursive: true });
      writeFileSync(join(cloneDir, 'boot'), 'a file where the dir belongs');

      const errors = jest.spyOn(console, 'error').mockReturnValue(undefined);
      const args = [BRAIN_CLI_BOOT_FLAG, bootMdPath];
      const result = genCloneBootForEnroll({
        actorDir,
        serial: SERIAL,
        cloneDir,
        args,
      });
      const told = errors.mock.calls.flat().join('\n');
      errors.mockRestore();
      return { actorDir, cloneDir, args, result, told };
    });

    when('[t0] a clone enrolls', () => {
      then("it boots on its actor's boot, and its dir stays", () => {
        expect(scene.result.args).toEqual(scene.args);
        expect(existsSync(scene.cloneDir)).toEqual(true);
      });

      then('the fault is named', () => {
        expect(scene.told).toContain('its own copy could not be written');
        // jest runs a test in a realm of its own, where an fs error renders by its class tag alone
        expect(scene.told).toMatch(/├─ \S+/);
      });

      then(
        'no boot is recorded of it, so its drift reads as unrecorded',
        () => {
          expect(getAllCloneSerialsWithBoot(scene)).toEqual([]);
        },
      );
    });
  });

  given('[case2] a boot dir that neither takes a write nor lets go', () => {
    const scene = useBeforeAll(async () => {
      const actorDir = join(genTempDir({ slug: 'clone-boot-left' }), 'actor');
      const brainDir = getBrainOndiskDir({ actorDir });
      mkdirSync(brainDir, { recursive: true });
      const bootMdPath = join(brainDir, 'boot.md');
      writeFileSync(bootMdPath, 'paddle out at dawn\n');
      const cloneDir = getCloneDir({ actorDir, serial: SERIAL });
      const bootDir = join(cloneDir, 'boot');
      mkdirSync(bootDir, { recursive: true });
      writeFileSync(join(bootDir, 'boot.md'), 'a boot from before');
      chmodSync(bootDir, 0o555);

      const errors = jest.spyOn(console, 'error').mockReturnValue(undefined);
      const args = [BRAIN_CLI_BOOT_FLAG, bootMdPath];
      const result = genCloneBootForEnroll({
        actorDir,
        serial: SERIAL,
        cloneDir,
        args,
      });
      const told = errors.mock.calls.flat().join('\n');
      errors.mockRestore();
      chmodSync(bootDir, 0o755);
      return { args, result, told };
    });

    when('[t0] a clone enrolls', () => {
      then(
        'it boots all the same, and is told that its drift can’t be trusted',
        () => {
          expect(scene.result.args).toEqual(scene.args);
          expect(scene.told).toContain(
            'put no trust in rhx clone boot drift for it',
          );
          expect(scene.told).not.toContain('can say naught of it');
        },
      );
    });
  });
});
