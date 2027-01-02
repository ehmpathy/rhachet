import type { IsoTimeStamp } from 'iso-time';

import type { MechKeeperStopRecord } from '@src/domain.objects/mech/MechKeeperStopRecord';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

/**
 * .what = what is told where a process that a keeper kept up was ended, and the keeper was not at fault
 * .why = its server is down, and no strike says so
 */
export const asMechKeeperEndedText = (input: {
  skill: string;
  cause: Extract<MechKeeperStopRecord, { cause: unknown }>['cause'];
  occurredAt: IsoTimeStamp;
}): string => {
  const { skill, cause, occurredAt } = input;
  const name = asMechName({ address: skill });
  const mech = asMechOfAddress({ address: skill });
  const ofRole = mech ? `the role ${mech.repo}/${mech.role}` : 'its role';
  const { why, fix } = {
    'role-spent': {
      why: `${ofRole} was at its budget.sum of iron.ram.size`,
      fix: 'see which skills fill it, with rhx roles mech statistics --by skill',
    },
    'repo-spent': {
      why: 'this repo was at its budget.sum of iron.ram.size',
      fix: 'see which skills fill it, with rhx roles mech statistics --by skill',
    },
    'host-kill': {
      why: 'this box ran out of ram',
      fix: `limit whatever fills the box by its own iron.ram.size, so the kernel ends that and not ${name}`,
    },
  }[cause];
  return [
    `⚡ a process that ${name} kept up was ended, since ${why}`,
    ...asTreeNodeLines({
      nodes: [
        `skill = ${skill}`,
        `at = ${occurredAt}`,
        `strike = none, since ${name} was not at fault`,
        `solve = ${fix}`,
      ],
      indent: '   ',
    }),
    '',
  ].join('\n');
};
