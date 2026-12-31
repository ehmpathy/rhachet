import type {
  MechKeeperEngine,
  MechKeeperEngineKept,
  MechKeeperEngineReach,
} from '@src/domain.objects/mech/MechKeeperEngine';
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
  return [
    `⚡ ${name} uses ${one ? `a ${first.noun}` : `${outside.length} processes`} outside its box, so no limit binds ${one ? 'it' : 'them'}`,
    ...asTreeNodeLines({
      nodes: [
        ...Array.from(outside, (kept) => `${kept.noun} = ${kept.name}`),
        {
          text: `to cap ${one ? 'it, remove it and start it' : 'them, remove them and start them'} again`,
          below: [...Array.from(outside, (kept) => kept.cure), `rhx ${name}`],
        },
      ],
      indent: '   ',
    }),
    '',
  ].join('\n');
};

/**
 * .what = the one line that is told of an engine whose processes no box of ours can have; null where all is well
 */
export const asMechKeeperEngineText = (input: {
  skill: string;
  engine: Pick<MechKeeperEngine, 'slug'>;
  reach: MechKeeperEngineReach;
}): string | null => {
  const { engine, reach } = input;
  const why = {
    absent: null,
    boxable: null,
    mute: `${engine.slug} gave no answer`,
    unboxable: `${engine.slug} here runs outside your own processes`,
  }[reach];
  return why === null
    ? null
    : `🌙 what ${asMechName({ address: input.skill })} starts by ${engine.slug} has no limit, since ${why}\n`;
};
