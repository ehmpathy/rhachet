import type {
  MechKeeperEngine,
  MechKeeperEngineReach,
} from '@src/domain.objects/mech/MechKeeperEngine';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';

/**
 * .what = the one line that is told of an engine whose processes no box of ours can have; null where all is well
 * .why = what it starts then has no limit, and no other word of ours would say so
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
    : `👉 what ${asMechName({ address: input.skill })} starts by ${engine.slug} has no limit, since ${why}\n`;
};
