import type { MechSockEventRecord } from '@src/domain.objects/mech/MechSockEventRecord';

/**
 * .what = is there a trigg that has yet to run this event?
 * .why = one that each trigg served or gave up on may be open still, for a person to see. no wake runs it, and it
 *   takes no one's room
 */
export const isMechSockEventOwed = (input: {
  event: MechSockEventRecord;
}): boolean => {
  const { dropped, triggs } = input.event;
  return (
    dropped === null &&
    Object.values(triggs).some(({ status }) => status === 'kept')
  );
};
