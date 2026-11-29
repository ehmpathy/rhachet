import type { BrainTokenCounter } from '@src/domain.operations/brainCost/getOneBrainTokenCounter';

import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import {
  asBootCapRefusalLines,
  type BootCapRefusal,
} from './asBootCapRefusalLines';
import { asBootCapWriteProposed } from './asBootCapWriteProposed';
import { asBootCapWriteTarget } from './asBootCapWriteTarget';
import { calcBootPayloadTokens } from './calcBootPayloadTokens';
import { genBootPayload } from './genBootPayload';
import { getAllBootSpecEntriesDropped } from './getAllBootSpecEntriesDropped';
import { getOneBootSourceFromSpecPath } from './getOneBootSourceFromSpecPath';

/**
 * .what = the verdict of the write-time cap on one tool call
 */
export type BootCapVerdict =
  | { decision: 'allow'; reason: string }
  | { decision: 'refuse'; refusal: BootCapRefusal; lines: string[] };

/**
 * .what = the verdict on one proposed write to a `.this` role's boot: allow, or refuse with the fix
 * .why = a role's boot.yml declares `budget.tokens`, and a boot past it fails every seat's stop
 *        check. the writer is the one seat that can cure it cheaply, while the file is open, so the
 *        refusal lands at the write rather than at a stop an hour later
 *
 * the refusals:
 *   - `orphan`  a .md.min under briefs/ with no .md beside it
 *   - `dropped` a boot.yml write that adds an entry the boot drops with no error
 *   - `budget`  a write that lifts the boot past `budget.tokens`, unless the boot was already over
 *               and the write does not raise it (the cure is never the breach)
 *
 * the measure: exact. the boot's own render (`genBootPayload`) of the tree the write would leave,
 *   with the proposed bytes laid over the disk, and the boot's own count. the boot before the write
 *   is rendered only where the write would land over the budget, to tell a breach from a cure
 *
 * .note = the budget read is the one the write leaves: a write that raises `budget.tokens` is judged
 *   against the raised budget, since a deliberate raise is a cure the stop check names
 */
export const genBootCapVerdictOfWrite = async (
  input: {
    tool: string;
    toolInput: Record<string, unknown>;
    cwd: string;
  },
  context: { countTokens: BrainTokenCounter },
): Promise<BootCapVerdict> => {
  // only a write to a `.this` role's boot moves a boot
  if (!['Edit', 'Write', 'MultiEdit'].includes(input.tool))
    return { decision: 'allow', reason: 'not a write' };
  const filePath = input.toolInput.file_path;
  if (typeof filePath !== 'string' || !filePath)
    return { decision: 'allow', reason: 'no path' };
  const path = resolve(
    isAbsolute(filePath) ? filePath : join(input.cwd, filePath),
  );
  const target = asBootCapWriteTarget({ path });
  if (!target) return { decision: 'allow', reason: 'not a boot path' };
  const fileRel = relative(target.treeTop, path);

  // an orphan .md.min: a path test, no count
  const pathToSource = path.slice(0, -'.min'.length);
  if (path.endsWith('.md.min') && !existsSync(pathToSource))
    return asRefused({
      reason: 'orphan',
      specRel: target.specRel,
      fileRel,
      sourceRel: relative(target.treeTop, pathToSource),
    });

  // a role with no boot.yml declares no budget
  const pathToSpec = join(target.roleDir, 'boot.yml');
  if (!existsSync(pathToSpec))
    return { decision: 'allow', reason: 'no boot.yml' };

  // the bytes the write would leave
  const isNewFile = !existsSync(path);
  const current = isNewFile ? null : readFileSync(path, 'utf-8');
  const proposed = asBootCapWriteProposed({
    tool: input.tool,
    toolInput: input.toolInput,
    current,
  });
  if (proposed === null)
    return { decision: 'allow', reason: 'the edit cannot apply' };
  if (proposed === current) return { decision: 'allow', reason: 'same bytes' };

  // a boot.yml write that adds an entry the boot drops: refused, no count
  if (target.kind === 'spec') {
    const entriesAdded = getAllBootSpecEntriesDroppedAdded({
      before: current ?? '',
      after: proposed,
    });
    if (entriesAdded.length > 0)
      return asRefused({
        reason: 'dropped',
        specRel: target.specRel,
        fileRel,
        entries: entriesAdded,
      });
  }

  // the boot the write would leave, against the budget it would leave
  const source = getOneBootSourceFromSpecPath({
    pathToSpec,
    cwd: target.treeTop,
  });
  const payloadAfter = await genBootPayload(
    { source, subjects: null },
    { overlay: new Map([[path, proposed]]) },
  );
  const budget = payloadAfter?.budget?.tokens ?? null;
  if (!payloadAfter || budget === null)
    return { decision: 'allow', reason: 'no budget' };
  const tokensAfter = calcBootPayloadTokens(
    { of: payloadAfter },
    context,
  ).tokens;
  if (tokensAfter <= budget)
    return { decision: 'allow', reason: 'within budget' };

  // over: a write that does not raise a boot already over is the cure, never the breach
  const payloadBefore = await genBootPayload({ source, subjects: null });
  const tokensBefore = payloadBefore
    ? calcBootPayloadTokens({ of: payloadBefore }, context).tokens
    : 0;
  if (tokensAfter <= tokensBefore)
    return { decision: 'allow', reason: 'does not raise a boot already over' };
  return asRefused({
    reason: 'budget',
    role: target.role,
    specRel: target.specRel,
    fileRel,
    isNewFile,
    tokensBefore,
    tokensAfter,
    budget,
  });
};

/**
 * .what = a refusal verdict with its stderr lines
 */
const asRefused = (refusal: BootCapRefusal): BootCapVerdict => ({
  decision: 'refuse',
  refusal,
  lines: asBootCapRefusalLines({ refusal }),
});

/**
 * .what = the dropped entries a spec write adds: those of the text after that the text before lacks
 */
const getAllBootSpecEntriesDroppedAdded = (input: {
  before: string;
  after: string;
}): ReturnType<typeof getAllBootSpecEntriesDropped> => {
  const asKey = (
    one: ReturnType<typeof getAllBootSpecEntriesDropped>[number],
  ) => JSON.stringify(one);
  const keysBefore = new Set(
    getAllBootSpecEntriesDropped({ text: input.before }).map(asKey),
  );
  return getAllBootSpecEntriesDropped({ text: input.after }).filter(
    (one) => !keysBefore.has(asKey(one)),
  );
};
