import { getAllBinPathsOf } from '@src/infra/bin/getAllBinPathsOf';

import { accessSync, constants } from 'node:fs';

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

    /** where it may be, the likeliest first */
    paths: string[];
  } = {
    platform: process.platform,
    arch: process.arch,
    paths: getAllBinPathsOf({ name: 'mech.gate' }),
  },
): { path: string; lack: null } | { path: null; lack: MechGateLack } => {
  if (options.platform !== 'linux' || options.arch !== 'x64')
    return { path: null, lack: 'arch' };
  const path = options.paths.find(isProgram);
  return path ? { path, lack: null } : { path: null, lack: 'absent' };
};

/**
 * .what = may this person run it?
 */
const isProgram = (path: string): boolean => {
  try {
    accessSync(path, constants.X_OK);
    return true;
  } catch {
    // whatever keeps us from it, it is no program of ours to run
    return false;
  }
};
