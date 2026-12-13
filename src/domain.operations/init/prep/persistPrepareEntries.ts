import { ConstraintError } from 'helpful-errors';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import { withRepoMutex } from '@src/infra/lock/withRepoMutex';

import { join } from 'node:path';
import { findsertPrepareWithPrepareRhachetEntry } from './findsertPrepareWithPrepareRhachetEntry';
import { getOnePackageJsonOrNull } from './getOnePackageJsonOrNull';
import { getPrepareCommand } from './getPrepareCommand';
import { setOnePackageJson } from './setOnePackageJson';
import { upsertPrepareRhachetEntry } from './upsertPrepareRhachetEntry';

/**
 * .what = the report glyph for each effect a prepare entry can take
 */
const PREPARE_EFFECT_GLYPH: Record<
  'CREATED' | 'UPDATED' | 'APPENDED' | 'FOUND',
  string
> = {
  CREATED: '+',
  UPDATED: '↻',
  APPENDED: '↪',
  FOUND: '○',
};

/**
 * .what = persist rhachet init command to package.json prepare entries
 * .why = enables auto-setup on npm install for teammates
 *
 * .note = the command is a bare `rhachet init` (S7): the repo actor record names the roles
 *
 * .note = the read and the write hold the `package.json` mutex, so a peer `rhx init` that
 *   writes the same file cannot drop this one's entries
 */
export const persistPrepareEntries = async (
  input: Record<string, never>,
  context: ContextCli,
): Promise<{
  prepareRhachet: { effect: 'CREATED' | 'UPDATED' };
  prepare: { effect: 'CREATED' | 'APPENDED' | 'FOUND' };
}> => {
  const pkgPath = join(context.gitroot, 'package.json');
  const result = await withRepoMutex(
    { repoPath: context.gitroot, path: pkgPath },
    async () => persistPrepareEntriesWithinLock(input, context),
  );

  // report feedback
  //   .note = no lead blank: the block before it (the record) closes with one
  console.log('📦 persist prepare entries...');
  console.log(
    asPrepareEffectLine({
      effect: result.prepareRhachet.effect,
      entry: 'prepare:rhachet',
    }),
  );
  console.log(
    asPrepareEffectLine({ effect: result.prepare.effect, entry: 'prepare' }),
  );
  console.log('');

  return result;
};

/**
 * .what = one report line for the effect on one prepare entry, e.g. `   + [created] scripts["prepare"]`
 */
const asPrepareEffectLine = (input: {
  effect: keyof typeof PREPARE_EFFECT_GLYPH;
  entry: string;
}): string =>
  `   ${PREPARE_EFFECT_GLYPH[input.effect]} [${input.effect.toLowerCase()}] scripts["${input.entry}"]`;

/**
 * .what = the two package.json fields the prepare command reads: its name and its devDependencies
 * .why = package.json is untyped json, so each field is checked by its value: a name that is
 *   not a string reads as absent, and only the devDependency entries whose version is a string
 *   are kept
 */
const asPackageMetaForPrepare = (input: {
  pkg: Record<string, unknown>;
}): {
  pkgName: string | null;
  devDependencies: Record<string, string> | null;
} => {
  const { name, devDependencies } = input.pkg;
  const pkgName = typeof name === 'string' ? name : null;
  if (typeof devDependencies !== 'object' || devDependencies === null)
    return { pkgName, devDependencies: null };
  return {
    pkgName,
    devDependencies: Object.fromEntries(
      Object.entries(devDependencies).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
      ),
    ),
  };
};

/**
 * .what = the read, the two entry edits and the write, once the `package.json` mutex is held
 */
const persistPrepareEntriesWithinLock = (
  _input: Record<string, never>,
  context: ContextCli,
): {
  prepareRhachet: { effect: 'CREATED' | 'UPDATED' };
  prepare: { effect: 'CREATED' | 'APPENDED' | 'FOUND' };
} => {
  // read package.json; --prep needs one to write into
  const found = getOnePackageJsonOrNull({ dir: context.gitroot });
  if (!found)
    throw new ConstraintError('no package.json found', {
      gitroot: context.gitroot,
      pkgPath: join(context.gitroot, 'package.json'),
      hint: 'create a package.json at the gitroot first (pnpm init), then retry',
    });
  const { pkgPath, pkg } = found;

  // generate prepare command, from the fields of package.json it reads
  const prepareCommand = getPrepareCommand(asPackageMetaForPrepare({ pkg }));

  // upsert prepare:rhachet entry
  const upsertResult = upsertPrepareRhachetEntry({
    pkg,
    value: prepareCommand,
  });

  // findsert npm run prepare:rhachet into prepare entry
  const findsertResult = findsertPrepareWithPrepareRhachetEntry({
    pkg: upsertResult.pkg,
  });

  // write package.json back, whole
  setOnePackageJson({ pkgPath, pkg: findsertResult.pkg });

  return {
    prepareRhachet: { effect: upsertResult.effect },
    prepare: { effect: findsertResult.effect },
  };
};
