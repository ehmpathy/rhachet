import { getOneProcStartTicks } from '@src/infra/proc/getOneProcStartTicks';
import { isSkippableProcError } from '@src/infra/proc/isSkippableProcError';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { readdirSync, readFileSync } from 'node:fs';

/**
 * .what = a process that a clone's own shell started, and that the clone is no parent of any more
 */
export interface CloneProcLeft {
  pid: number;

  /** when it started, in ticks since boot: a pid is given to another in time, and the two together are not */
  startTicks: number;

  /** its command, on one line */
  command: string;
}

/**
 * .what = each process that a clone's own shell left alive, as `nohup x &` does
 * .why = it is no mech, so no budget reaches it, and no one sees it. it is named, and never ended: whoever left
 *   it may mean it to be there (F24)
 *
 * .note = one that lost its parent is given to a process above the clone. so the children of those few are all that
 *   is read, however many processes the box has; and of a whole family that was left, the eldest alone is named
 * .note = `pid` is any process within the clone. where none above it has the serial, none can be told apart
 * .note = what rhachet itself keeps in a node of its own, a keeper's box or its daemon, is not of the shell; nor
 *   is a peer clone that this one enrolled
 */
export const getAllCloneProcsLeft = (input: {
  serial: string;
  pid: number;
}): CloneProcLeft[] => {
  const isOfClone = (pid: number): boolean =>
    hasEnvWord({ pid, word: `${CLONE_ENV_KEYS.serial}=${input.serial}` });

  // from the process we are in, up: the last one that has the serial is the clone's own
  const line = getAllPidsUpFrom({ pid: input.pid });
  const root = line.filter(isOfClone).at(-1);
  if (root === undefined) return [];

  return line
    .slice(line.indexOf(root) + 1)
    .flatMap((pid) => getAllPidsBelow({ pid }))
    .flatMap((pid) => {
      if (pid === root || !isOfClone(pid) || isInNodeOfOurs({ pid })) return [];
      if (hasEnvWord({ pid, word: `${CLONE_ENV_KEYS.hostDetached}=` }))
        return [];
      const command = asCommandOrNull({ pid });
      const startTicks = getOneProcStartTicks({ pid });
      return command && startTicks !== null
        ? [{ pid, startTicks, command }]
        : [];
    });
};

/** a process and each above it, the nearest first */
const getAllPidsUpFrom = (input: { pid: number }): number[] => {
  const line: number[] = [];
  let at = input.pid;
  while (at > 0 && !line.includes(at)) {
    line.push(at);

    // its name is in parentheses, and may have one in it too, so the fields are read after the last
    const text = getProcTextOrNull({ pid: at, file: 'stat' }) ?? '';
    at = Number(text.slice(text.lastIndexOf(')') + 2).split(' ')[1] ?? 0);
  }
  return line;
};

/** the processes that have this one as their parent, whichever thread of it they are of */
const getAllPidsBelow = (input: { pid: number }): number[] => {
  const { pid } = input;
  const threads = ((): string[] => {
    try {
      return readdirSync(`/proc/${pid}/task`);
    } catch (error) {
      if (isSkippableProcError(error)) return [];
      throw error;
    }
  })();
  return threads.flatMap((thread) => {
    const file = `task/${thread}/children` as const;
    const text = getProcTextOrNull({ pid, file }) ?? '';
    return text.split(/\s+/).flatMap((one) => (one ? [Number(one)] : []));
  });
};

/** whether its env has that word; one that ends with `=` is met by any value */
const hasEnvWord = (input: { pid: number; word: string }): boolean => {
  const text = getProcTextOrNull({ pid: input.pid, file: 'environ' });
  const { word } = input;
  return (text ?? '')
    .split('\0')
    .some((one) => (word.endsWith('=') ? one.startsWith(word) : one === word));
};

/** `…/rhachet/<tree8>/…`, `…/rhachet.keyrack`, and each `rhachet-….slice` */
const isInNodeOfOurs = (input: { pid: number }): boolean =>
  /\/rhachet[./-]/.test(
    getProcTextOrNull({ pid: input.pid, file: 'cgroup' }) ?? '',
  );

/** its command, on one line; null for one that has none */
const asCommandOrNull = (input: { pid: number }): string | null => {
  const text = getProcTextOrNull({ pid: input.pid, file: 'cmdline' }) ?? '';
  const command = text.split('\0').join(' ').replace(/\s+/g, ' ').trim();
  return command === '' ? null : command;
};

/** null for one that is gone by now, or that is another person's */
const getProcTextOrNull = (input: {
  pid: number;
  file: 'stat' | 'environ' | 'cgroup' | 'cmdline' | `task/${string}/children`;
}): string | null => {
  try {
    return readFileSync(`/proc/${input.pid}/${input.file}`, 'utf8');
  } catch (error) {
    if (isSkippableProcError(error)) return null;
    throw error;
  }
};
