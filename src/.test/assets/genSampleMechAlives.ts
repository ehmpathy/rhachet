import { asIsoTimeStamp } from 'iso-time';

import type { MechInvocationAliveSince } from '@src/domain.operations/mech/invocation/getAllMechInvocationsAliveSince';

/**
 * .what = so many invocations of one skill, called by hand at 14:00 and a minute apart, each alive yet
 */
export const genSampleMechAlives = (input: {
  count: number;
}): MechInvocationAliveSince[] =>
  Array.from({ length: input.count }, (_, index) => ({
    slug: `0a1b2c3d-${index + 1}-${4000 + index}`,
    skill: 'skill://repo=surfschool/role=surfer/skill=wait.tide',
    trigg: 'call',
    invoke: null,
    trigg8: null,
    clone: null,
    since: asIsoTimeStamp(`2026-12-29T14:0${index}:00.000Z`),
  }));
