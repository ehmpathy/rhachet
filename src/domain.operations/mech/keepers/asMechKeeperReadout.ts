import { getDuration, type IsoTimeStamp } from 'iso-time';

import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechFigureText } from '@src/domain.operations/mech/text/asMechFigureText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import type { MechKeeperSeen, MechKeeperUse } from './getAllMechKeepers';

/** what a person calls each key of a box */
const NAMES: Record<MechKeeperUse['key'], string> = {
  'iron.cpu.rate': 'cpu',
  'iron.ram.size': 'ram',
  'proc.depth': 'depth',
};

/**
 * .what = a keeper → its branch: why it is one, what it keeps up, what that uses, and how to end it
 */
export const asMechKeeperReadout = (input: {
  seen: MechKeeperSeen;
  now: IsoTimeStamp;
}): TreeNode => {
  const { seen, now } = input;
  const { box, skill, reason } = seen;
  const name = asMechName({ address: skill });
  const asNodes = (): TreeNode[] => {
    if (box.kind === 'empty')
      return ['box = empty, since naught of it is up', `rhx ${name} starts it`];
    if (box.kind === 'shut')
      return [
        `box = ${box.slice} · shut, and no process lives in it`,
        box.by === 'quarantine'
          ? `it is quarantined, see rhx roles mech quarantine get --skill ${name}`
          : `rhx ${name} opens it, and naught else does`,
      ];
    return [
      [
        `box = ${box.slice}`,
        ...(box.filled
          ? [
              `up ${asMechFigureText({
                figure: getDuration({
                  of: { range: { since: box.filled.since, until: now } },
                }),
              })}`,
              `by ${box.filled.trigg}${
                box.filled.clone === null
                  ? ''
                  : `, of ${asCloneAddressHuman({ slug: null, serial: box.filled.clone })}`
              }`,
            ]
          : ['up']),
      ].join(' · '),
      `against its limits = ${box.uses.flatMap((use) => [asTextOfUse({ use })]).join(' · ')}`,
      `end it with rhx roles skills keepers del --skill ${name}`,
    ];
  };
  return { text: skill, below: [`reason = ${reason}`, ...asNodes()] };
};

const asTextOfUse = (input: { use: MechKeeperUse }): string => {
  const { key, used, limit } = input.use;
  const [unit = '', count = ''] =
    used === null ? [] : asMechFigureText({ figure: used }).split(' ');
  const [unitOfLimit = '', countOfLimit = ''] =
    limit === null ? [] : asMechFigureText({ figure: limit }).split(' ');
  return [
    NAMES[key],
    used === null ? 'not known yet,' : `${unit} ${count}`,
    limit === null
      ? 'with no limit'
      : `of ${unit === unitOfLimit ? countOfLimit : `${unitOfLimit} ${countOfLimit}`}`,
  ].join(' ');
};
