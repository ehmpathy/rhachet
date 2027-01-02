import { getOneCloneByRef } from '@src/domain.operations/clone/getOneCloneByRef';

/**
 * .what = a clone that an event is for, by its serial → the serial, and the slug it has, if it is alive and named
 * .why = a named clone is read by its slug, and a clone that is gone has none found, so it is read by its short serial
 */
export const getOneMechSockCloneOfSerial = (input: {
  repoPath: string;
  serial: string;
}): { serial: string; slug: string | null } => {
  const { repoPath, serial } = input;
  const found = getOneCloneByRef({
    repoPath,
    ref: { by: 'serial', serial },
  });
  return { serial, slug: found?.slug ?? null };
};
