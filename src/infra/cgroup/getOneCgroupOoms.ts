import { getOneCgroupText } from './getOneCgroupText';

/**
 * .what = how often ram ran out in one node, since it was made
 */
export interface CgroupOoms {
  /** how many processes the kernel ended in it, however deep, whichever limit or host that was for */
  killed: number;

  /** how often its own limit was met, and how often one below it was */
  met: { own: number; below: number };
}

/**
 * .what = the kernel's own count of what it ended in a node for lack of ram; null where it has none
 * .why = that count outlives whoever was there to see it, so what broke in the night is read by day
 *
 * .note = `memory.events` has all below it, and `memory.events.local` the node alone. so the two apart tell
 *   whose limit it was
 * .note = the node alone is read first. each count only rises, so what comes between the two reads is in the whole at
 *   most, and the whole is never the lesser
 */
export const getOneCgroupOoms = (input: {
  node: string;
}): CgroupOoms | null => {
  const { node } = input;
  const local = getOneCgroupText({ node, file: 'memory.events.local' });
  const whole = getOneCgroupText({ node, file: 'memory.events' });
  const killed = getOneCount({ text: whole, name: 'oom_kill' });
  const met = getOneCount({ text: whole, name: 'oom' });
  const own = getOneCount({ text: local, name: 'oom' });
  if (killed === null || met === null || own === null) return null;
  return { killed, met: { own, below: met - own } };
};

const getOneCount = (input: { text: string; name: string }): number | null => {
  const found = new RegExp(`^${input.name} (\\d+)$`, 'm').exec(input.text);
  return found ? Number(found[1]) : null;
};
