import { mkdirSync, readdirSync, symlinkSync } from 'node:fs';
import { basename, join } from 'node:path';
import { getHookDispatcherPath } from './getHookDispatcherText';

const REPO_ROOT = join(__dirname, '../../..');

/**
 * .what = link the rhachet this repo builds into a fixture repo, as a consumer reaches it
 *
 * .note = `instead` is by the names in `bin/`: a path to have there in place of our own; null, and it isn't there
 */
export const setRhachetLinkedInto = (input: {
  cwd: string;
  instead?: Record<string, string | null>;
}): void => {
  const modules = join(input.cwd, 'node_modules');
  mkdirSync(join(modules, '.bin'), { recursive: true });
  symlinkSync(join(REPO_ROOT, 'bin/rhx'), join(modules, '.bin/rhx'));
  symlinkSync(join(REPO_ROOT, 'bin/run'), join(modules, '.bin/rhachet'));
  const linked = join(modules, 'rhachet');
  const dispatcher = getHookDispatcherPath();
  const instead: Record<string, string | null> = {
    ...(basename(dispatcher) === 'hooks.dispatch.sh'
      ? {}
      : { 'hooks.dispatch.sh': dispatcher }),
    ...input.instead,
  };
  if (Object.keys(instead).length === 0) {
    symlinkSync(REPO_ROOT, linked);
    return;
  }

  // the same package, link by link, save those few files
  mkdirSync(join(linked, 'bin'), { recursive: true });
  for (const name of readdirSync(REPO_ROOT))
    if (name !== 'bin') symlinkSync(join(REPO_ROOT, name), join(linked, name));
  for (const name of readdirSync(join(REPO_ROOT, 'bin'))) {
    const path =
      name in instead ? instead[name] : join(REPO_ROOT, 'bin', name);
    if (path) symlinkSync(path, join(linked, 'bin', name));
  }
};
