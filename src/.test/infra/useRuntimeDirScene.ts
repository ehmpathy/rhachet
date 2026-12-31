import { genTempDir, useBeforeAll } from 'test-fns';

import { join } from 'node:path';

/**
 * .what = point the runtime dir (and, on ask, the aws config) at a fresh temp dir for one case
 * .why = the sso login record lives under `getTempDir()`, and its target is read from the aws
 *        config; each case owns its own dir, so no case reads a record another left, and the
 *        host's real runtime dir and ~/.aws/config are never touched
 *
 * .note = restores each env var it set, after the case
 */
export const useRuntimeDirScene = (input: {
  slug: string;
  isolateAwsConfig: boolean;
}): { path: string } => {
  const envBefore = {
    XDG_RUNTIME_DIR: process.env['XDG_RUNTIME_DIR'],
    AWS_CONFIG_FILE: process.env['AWS_CONFIG_FILE'],
  };
  const scene = useBeforeAll(async () => {
    const dir = genTempDir({ slug: input.slug });
    process.env['XDG_RUNTIME_DIR'] = dir;
    if (input.isolateAwsConfig)
      process.env['AWS_CONFIG_FILE'] = join(dir, 'aws.config.absent');
    return { path: dir };
  });
  afterAll(() => {
    Object.entries(envBefore).forEach(([key, value]) => {
      if (value === undefined) delete process.env[key];
      if (value !== undefined) process.env[key] = value;
    });
  });
  return scene;
};
