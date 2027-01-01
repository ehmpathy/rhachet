import { computeBootMode } from '@src/domain.operations/role/computeBootMode';
import { getOneRoleBootSpecOrFaultFromPath } from '@src/domain.operations/role/getOneRoleBootSpecOrFaultFromPath';
import { parseBootYamlRaw } from '@src/domain.operations/role/parseBootYamlRaw';
import { readOneBootSpecFile } from '@src/domain.operations/role/readOneBootSpecFile';

import { existsSync, renameSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';
import { asBudgetTokensText } from './asBudgetTokensText';

/**
 * .what = the least budget a repo's own boot gets when it declares none
 * .why = a repo's own boot grows with every brief its authors add and no one trims, so it
 *        is capped from the start. a declared budget of any size is the author's, and kept
 */
export const BUDGET_TOKENS_DEFAULT = 5_000;

/**
 * .what = the budget block, inserted after the spec's lead comment lines
 * .why = the header comments explain the spec, so the budget sits right under them and
 *        above the payload it caps — the place a reader looks for it
 */
const asBootYmlWithBudget = (input: {
  content: string;
  tokens: number;
}): string => {
  const lines = input.content.split('\n');
  const indexFirstKey = lines.findIndex(
    (line) => line.trim() !== '' && !line.trimStart().startsWith('#'),
  );
  const at = indexFirstKey === -1 ? lines.length : indexFirstKey;
  return [
    ...lines.slice(0, at),
    'budget:',
    `  tokens: ${asBudgetTokensText({ tokens: input.tokens })}`,
    ...lines.slice(at),
  ].join('\n');
};

/**
 * .what = the budget a boot with none gets: the default, or its weight now where that is more
 * .why = a budget under what the boot already weighs would refuse its next stop, over a file
 *        its author never touched. so it starts at the next thousand up, and only growth is told of
 */
const getOneBudgetOwed = async (input: {
  pathToBoot: string;
  repoPath: string;
}): Promise<number> => {
  // loaded here alone, so an init that owes no budget never loads the token counter
  const { getAllRepoBootSpecCosts } = await import(
    '@src/domain.operations/boot/getAllRepoBootSpecCosts'
  );
  const { costs } = await getAllRepoBootSpecCosts({
    cwd: input.repoPath,
    globs: [relative(input.repoPath, input.pathToBoot)],
    subjects: false,
  });

  // a boot whose parts can't be read has no weight; the stop names that fault
  const tokensNow = costs[0]?.tokens ?? 0;
  return Math.max(BUDGET_TOKENS_DEFAULT, Math.ceil(tokensNow / 1_000) * 1_000);
};

/**
 * .what = findserts `budget.tokens` into an extant boot.yml that declares a payload
 * .why = a declared budget of any size is kept; only an absent one is created
 *
 * .note = a boot.yml with no payload key has no payload to cap (`computeBootMode` refuses a
 *   budget alone), and an absent boot.yml is left for its author, since a created spec would
 *   change what the role boots
 */
export const findsertBudgetIntoBootYml = async (input: {
  pathToBoot: string;
  repoPath: string;
}): Promise<
  { budget: 'created'; tokens: number } | { budget: 'extant' | 'absent' }
> => {
  if (!existsSync(input.pathToBoot)) return { budget: 'absent' };

  // a spec that will not parse — bad yaml, a mixed mode, a stray `of:` — is left for its author;
  //   the render sets it aside and names it (`rule.forbid.content-checks-that-halt-enroll`), so
  //   this guard never halts the remedy path
  const { fault } = getOneRoleBootSpecOrFaultFromPath({
    pathToSpec: input.pathToBoot,
  });
  if (fault) return { budget: 'absent' };

  // .note = a spec that vanishes after the check is classified as a caller race
  const content = readOneBootSpecFile({ pathToSpec: input.pathToBoot });
  const raw = parseBootYamlRaw({ content, path: input.pathToBoot });
  if (!raw || typeof raw !== 'object') return { budget: 'absent' };
  if ('budget' in raw) return { budget: 'extant' };

  // no payload to cap
  const mode = computeBootMode({
    raw: Object.fromEntries(Object.entries(raw)),
  });
  if (mode === 'none') return { budget: 'absent' };

  // temp write + rename, so a crash mid-write never leaves a half-written spec
  const tokens = await getOneBudgetOwed(input);
  const pathTemp = `${input.pathToBoot}.${process.pid}.tmp`;
  writeFileSync(pathTemp, asBootYmlWithBudget({ content, tokens }));
  renameSync(pathTemp, input.pathToBoot);
  return { budget: 'created', tokens };
};
