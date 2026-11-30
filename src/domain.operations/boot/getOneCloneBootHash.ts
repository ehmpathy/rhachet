import { getCloneBootPaths } from './getCloneBootPaths';
import { getOneCloneBootMeta } from './getOneCloneBootMeta';

/**
 * .what = the hash of the boot one clone booted on, or null where rhachet has no copy of it
 * .why = the enroll report and `rhx clone boot version` each name this hash; one read owns it
 */
export const getOneCloneBootHash = (input: {
  actorDir: string;
  serial: string;
}): string | null => {
  const paths = getCloneBootPaths({
    actorDir: input.actorDir,
    serial: input.serial,
  });
  return getOneCloneBootMeta({ path: paths.metaJson })?.booted.hash ?? null;
};
