import type { MechKeeperEngineKept } from '@src/domain.objects/mech/MechKeeperEngine';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

/**
 * .what = what is told where a keeper uses what an engine runs outside its box; null where there is none
 * .why = no limit binds that, and it isn't the keeper's fault: it was up before, or someone started it by hand
 */
export const asMechKeeperOutsideText = (input: {
  skill: string;
  outside: MechKeeperEngineKept[];
}): string | null => {
  const { outside } = input;
  const [first] = outside;
  if (!first) return null;
  const name = asMechName({ address: input.skill });
  const one = outside.length === 1;

  // the engines' own noun where they share it, else the plain word for each
  const noun = outside.every((kept) => kept.noun === first.noun)
    ? `${first.noun}s`
    : 'processes';
  return [
    `⚡ ${name} uses ${one ? `a ${first.noun}` : `${outside.length} ${noun}`} outside its box, so no limit binds ${one ? 'it' : 'them'}`,
    ...asTreeNodeLines({
      nodes: [
        ...Array.from(outside, (kept) => `${kept.noun} = ${kept.name}`),
        {
          text: `to limit ${one ? 'it, remove it and start it' : 'them, remove them and start them'} again`,
          below: [...Array.from(outside, (kept) => kept.cure), `rhx ${name}`],
        },
      ],
      indent: '   ',
    }),
    '',
  ].join('\n');
};
