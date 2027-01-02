import type { MechSockEventRecord } from '@src/domain.objects/mech/MechSockEventRecord';

/**
 * .what = a trigg's address, where it is of a sock; null for any other
 */
export const asMechSockAddress = (input: {
  address: string;
}): MechSockEventRecord['trigg'] | null => {
  const [, source] = /^sock:\/\/(.+)$/.exec(input.address) ?? [];
  return source === undefined ? null : `sock://${source}`;
};
