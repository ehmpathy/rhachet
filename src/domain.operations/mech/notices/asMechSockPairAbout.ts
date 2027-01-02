import type { MechSockPairOpen } from './getAllMechSockPairsOpen';

/**
 * .what = the letters that name a trigg of a sock and a recipient, in what a notice is about
 * .why = they are the same for as long as that pair is there, so a notice already told is known again
 */
export const asMechSockPairAbout = (input: {
  pair: MechSockPairOpen;
}): string => {
  const { recipient, trigg8 } = input.pair;
  return [recipient.trigg, trigg8, recipient.clone ?? 'tree'].join(' ');
};
