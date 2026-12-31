import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

/**
 * .what = what a skill's strike, marker, or record is told as, where the disk would not take it
 * .why = the invocation went as it went, and only this says that no file has it
 */
export const asMechLossText = (input: {
  skill: string;
  what: 'strike' | 'quarantine' | 'record';
  dir: string;
  cause: string;
}): string =>
  [
    `💥 MalfunctionError: a ${input.what} of ${asMechName({ address: input.skill })} could not be written`,
    ...asTreeNodeLines({
      nodes: [
        `skill = ${input.skill}`,
        `dir = ${input.dir}`,
        `cause = ${input.cause}`,
        input.what === 'quarantine'
          ? 'fix: clear space on that disk. it binds from memory till then, and is written as soon as it can be'
          : `fix: clear space on that disk; the next ${input.what} lands as usual`,
      ],
      indent: '   ',
    }),
    '',
  ].join('\n');
