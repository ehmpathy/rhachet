import type { MechSockWakeSent } from '@src/domain.objects/mech/MechSockWakeSent';

/**
 * .what = the line that a sock was sent → why
 *
 * .note = no event's line begins with either word: it is json
 */
export const asMechSockWakeSent = (input: {
  line: string;
}): MechSockWakeSent => {
  const { line } = input;
  if (line.trim() === '') return { word: 'ask' };
  const [, trigg8] = /^room ([0-9a-f]{8})$/.exec(line) ?? [];
  if (trigg8) return { word: 'room', trigg8 };
  const [, clone, rest] = /^for (\S+) (.*)$/s.exec(line) ?? [];
  return clone && rest !== undefined
    ? { word: 'event', clone, line: rest }
    : { word: 'event', clone: null, line };
};
