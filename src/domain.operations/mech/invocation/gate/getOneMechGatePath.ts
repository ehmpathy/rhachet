import { getOneBinPathOf } from '@src/infra/bin/getOneBinPathOf';
import { isProgram } from '@src/infra/host/isProgram';

/**
 * .what = why no gate can be used here
 *
 * .note = `arch`: we build none for this kind of box. `absent`: this rhachet has none in its `bin/`
 */
export type MechGateLack = 'arch' | 'absent';

/**
 * .what = the gate's own program, or why there is none to use
 * .why = a box with no gate still runs each skill, unwatched, so whoever starts one asks this first
 *
 * .note = it is there, and may still say `unable` once it is asked: that one is its own word
 */
export const getOneMechGatePath = (
  options: {
    platform: string;
    arch: string;

    /** where it is, where this rhachet has one */
    path: string;
  } = {
    platform: process.platform,
    arch: process.arch,
    path: getOneBinPathOf({ name: 'mech.gate' }),
  },
): { path: string; lack: null } | { path: null; lack: MechGateLack } => {
  const { platform, arch, path } = options;
  if (platform !== 'linux' || arch !== 'x64')
    return { path: null, lack: 'arch' };
  return isProgram({ path })
    ? { path, lack: null }
    : { path: null, lack: 'absent' };
};
