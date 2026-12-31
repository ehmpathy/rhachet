import type { MechSockWakeSent } from '@src/domain.objects/mech/MechSockWakeSent';

/**
 * .what = why a sock is sent to → the line that says so, its line break left out
 * .why = the way back from `asMechSockWakeSent`: whoever sends one writes it here
 */
export const asMechSockSentLine = (input: {
  sent: MechSockWakeSent;
}): string => {
  const { sent } = input;
  if (sent.word === 'ask') return '';
  if (sent.word === 'room') return `room ${sent.trigg8}`;
  return sent.clone === null ? sent.line : `for ${sent.clone} ${sent.line}`;
};
