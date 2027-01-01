import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { closeSync, openSync, readSync } from 'node:fs';
import type { MechUnwatchedCause } from './asMechUnwatchedText';

/** of a program's first bytes: the magic that it is an elf, and where its kind of cpu is */
const ELF = { magic: '\x7fELF', cpuAt: 18, size: 20 } as const;

/** the one kind of cpu that we build a gate for, as an elf has it: x86-64 */
const CPU_OF_OURS = 62;

/**
 * .what = why no gate watched, one step nearer to its cure: one that said no word may be of another kind of cpu
 * .why = a `node_modules` that was copied from another box has the gate of that one. to run it again is no
 *   cure then, and an install on this box is
 *
 * .note = the file is read only where the gate was silent, so no sound start pays for it
 * .note = its own head says so, and no error of a start does: whoever started it may have taken it for a text
 */
export const getOneMechUnwatchedCause = (input: {
  cause: MechUnwatchedCause;

  /** the gate that was asked; null where there is none */
  gate: string | null;
}): MechUnwatchedCause => {
  if (input.cause !== 'silent' || input.gate === null) return input.cause;
  const cpu = getOneCpuOfProgram({ path: input.gate });
  return cpu === null || cpu === CPU_OF_OURS ? 'silent' : 'foreign';
};

/** null where it can't be read, or is no elf */
const getOneCpuOfProgram = (input: { path: string }): number | null => {
  const head = Buffer.alloc(ELF.size);
  try {
    const fd = openSync(input.path, 'r');
    try {
      if (readSync(fd, head, 0, ELF.size, 0) < ELF.size) return null;
    } finally {
      closeSync(fd);
    }
  } catch (error) {
    // one that is gone or can't be read by now was silent all the same
    if (asErrnoCode({ error }) === null) throw error;
    return null;
  }
  const magic = head.subarray(0, ELF.magic.length).toString('latin1');
  return magic === ELF.magic ? head.readUInt16LE(ELF.cpuAt) : null;
};
