import { ConstraintError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { getAllCloneSerialsWithBoot } from '@src/domain.operations/boot/getAllCloneSerialsWithBoot';
import { BRAIN_CLI_BOOT_FLAG } from '@src/domain.operations/enroll/asBrainCliSpawnArgs';

import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { genCloneBootForEnroll } from './genCloneBootForEnroll';
import { getCloneDir } from './getCloneDir';

const SERIAL = '0000aaaa-1111-2222-3333-444455556666';

/**
 * .what = what `genCloneBootForEnroll` said on stderr while it ran, and what it gave back
 *
 * .mock = `console.error`, as a recorder that says naught to the terminal, and no part of the subject under test
 * .why = the subject names a disk fault on stderr, a process global, and that word is what each case asserts. a spy
 *        that records it is the one way to read it from in-process, and it fakes no service: the real
 *        `genCloneBootForEnroll` runs, over a real disk that refuses the write
 * .real = none: no acceptance fixture makes a clone dir that refuses a write on demand, so this suite is the proof
 *         of the word itself, and `invokeEnroll.ts` only prints it
 */
const runWhileTold = (input: {
  actorDir: string;
  cloneDir: string;
  args: string[];
}): { result: { args: string[] }; told: string } => {
  const errors = jest.spyOn(console, 'error').mockReturnValue(undefined);
  try {
    const result = genCloneBootForEnroll({ ...input, serial: SERIAL });
    return { result, told: errors.mock.calls.flat().join('\n') };
  } finally {
    errors.mockRestore();
  }
};

/**
 * .what = the told text with the words of the disk masked, as its class tag and its path differ by realm and box
 * .note = the frame, the glyph, the order, and each line that is ours stay live
 */
const asToldMasked = (input: { told: string }): string =>
  input.told
    .replace(
      /^(\s+[├└]─ )(?!so rhx|what was written).*$/gm,
      '$1<the fault of the disk>',
    )
    .replace(/(drift for it, since ).*$/gm, '$1<the fault of the disk>');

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

      const args = [BRAIN_CLI_BOOT_FLAG, bootMdPath];
      const { result, told } = runWhileTold({ actorDir, cloneDir, args });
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
        expect(asToldMasked({ told: scene.told })).toMatchSnapshot();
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
      // a root process writes through any mode, so this case cannot observe the refusal as root
      if (process.getuid?.() === 0)
        throw new ConstraintError('this case needs a non-root user', {
          hint: 'run the suite as a non-root user, as ci does',
        });
      chmodSync(bootDir, 0o555);

      const args = [BRAIN_CLI_BOOT_FLAG, bootMdPath];
      const { result, told } = runWhileTold({ actorDir, cloneDir, args });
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
          expect(asToldMasked({ told: scene.told })).toMatchSnapshot();
        },
      );
    });
  });
});
