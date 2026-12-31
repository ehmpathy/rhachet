import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneCgroupDelegated } from './getOneCgroupDelegated';

/**
 * .what = where a process is, now that it was asked to leave
 */
export type ProcOutOfCgroup =
  | { place: 'moved' | 'elsewhere' }
  | { place: 'stuck'; cause: unknown };

/**
 * .what = move this very process out of any node below one of these, into another
 * .why = whoever outlives the invocation that started it is no part of it: a keyrack daemon and a clone
 *   would be ended with it, and what they use would be on its budget
 *
 * .note = `under` and `into` are paths from the person's own root down, `rhachet` and `rhachet.clones`
 * .note = a process that is in none of them stays where it is: `elsewhere`. so too on a box with no such tree
 * .note = it throws naught. where the kernel says no, the process is `stuck`, and its caller goes on: a
 *   clone must boot whatever comes of this
 */
export const setProcOutOfCgroup = (input: {
  under: string[];
  into: string;
}): ProcOutOfCgroup => {
  const found = getOneCgroupDelegated({ pid: process.pid });
  if (found.root === null) return { place: 'elsewhere' };
  const isUnder = input.under.some((one) =>
    `${found.node}/`.startsWith(`${join(found.root, one)}/`),
  );
  if (!isUnder) return { place: 'elsewhere' };
  try {
    const into = join(found.root, input.into);
    mkdirSync(into, { recursive: true });

    // the kernel moves each of its threads by this one word
    writeFileSync(join(into, 'cgroup.procs'), String(process.pid));
    return { place: 'moved' };
  } catch (cause) {
    return { place: 'stuck', cause };
  }
};
