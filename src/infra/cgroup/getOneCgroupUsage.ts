import type { IsoDuration } from 'iso-time';

import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';

import { join } from 'node:path';

/**
 * .what = what the kernel counts of one node, with all that is below it
 *
 * .note = each `max`, and each span, is since that node was made. null where this kernel has no such figure
 */
export interface CgroupUsage {
  /** which node it is: `<8 of the boot id>.<its number in the kernel>`. one made again has another */
  slug: string;

  /** cpu time, in all */
  cpu: IsoDuration | null;

  /** how long its own rate had it wait, in all */
  throttled: IsoDuration | null;
  ram: {
    now: IsoQuant<'B'> | null;
    max: IsoQuant<'B'> | null;

    /** the part of `now` that is file cache, which the kernel gives back before it ends anyone */
    cache: IsoQuant<'B'> | null;
  };
  tasks: {
    now: IsoQuant<'TASK'> | null;
    max: IsoQuant<'TASK'> | null;
  };
}

/**
 * .what = a node → what is in use in it, and the most there ever was; null where it isn't there
 * .why = a server goes on long after the invocation that began it, so what it uses is asked of its node
 *
 * .note = shared memory is in the kernel's figure for files, and is not given back, so it is no cache here
 */
export const getOneCgroupUsage = (input: {
  node: string;
}): CgroupUsage | null => {
  const boot = getFileContentOrNull({
    path: '/proc/sys/kernel/random/boot_id',
  });
  const stat = getFileStatOrNull({ path: input.node });
  if (!stat?.isDirectory()) return null;
  const textOf = (file: string): string =>
    getTextOfNode({ path: join(input.node, file) });
  const [cpu, ram] = [textOf('cpu.stat'), textOf('memory.stat')];
  const [file, shmem] = [
    getOneFigure({ text: ram, name: 'file' }),
    getOneFigure({ text: ram, name: 'shmem' }),
  ];
  return {
    slug: `${(boot ?? '').slice(0, 8)}.${stat.ino}`,
    cpu: asSpanOfMicros(getOneFigure({ text: cpu, name: 'usage_usec' })),
    throttled: asSpanOfMicros(
      getOneFigure({ text: cpu, name: 'throttled_usec' }),
    ),
    ram: {
      now: asQuant('B', asCount(textOf('memory.current'))),
      max: asQuant('B', asCount(textOf('memory.peak'))),
      cache: asQuant(
        'B',
        file === null ? null : Math.max(0, file - (shmem ?? 0)),
      ),
    },
    tasks: {
      now: asQuant('TASK', asCount(textOf('pids.current'))),
      max: asQuant('TASK', asCount(textOf('pids.peak'))),
    },
  };
};

/** empty where this kernel has no such file, or the node was taken away as we read it (`ENODEV`) */
const getTextOfNode = (input: { path: string }): string => {
  try {
    return getFileContentOrNull(input) ?? '';
  } catch (error) {
    if (asErrnoCode({ error }) === 'ENODEV') return '';
    throw error;
  }
};

/** a file with one figure per line, each after its name */
const getOneFigure = (input: { text: string; name: string }): number | null =>
  asCount(
    new RegExp(`^${input.name} (\\d+)$`, 'm').exec(input.text)?.[1] ?? '',
  );

const asCount = (text: string): number | null =>
  /^\d+$/.test(text.trim()) ? Number(text) : null;

const asQuant = <TUnit extends 'B' | 'TASK'>(
  unit: TUnit,
  count: number | null,
): `${TUnit} ${number}` | null => (count === null ? null : `${unit} ${count}`);

const asSpanOfMicros = (micros: number | null): IsoDuration | null =>
  micros === null ? null : { milliseconds: Math.round(micros / 1000) };
