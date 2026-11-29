import { ConstraintError } from 'helpful-errors';

import type { BrainTokenCounter } from '@src/domain.operations/brainCost/getOneBrainTokenCounter';
import { asBriefPathLessMin } from '@src/domain.operations/briefs/asBriefPathLessMin';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  asBootBudgetRefusalLines,
  type BootBudgetRefusal,
} from './asBootBudgetRefusalLines';
import { asBootBudgetWritePathAbsolute } from './asBootBudgetWritePathAbsolute';
import { asBootBudgetWriteProposed } from './asBootBudgetWriteProposed';
import { asBootBudgetWriteTarget } from './asBootBudgetWriteTarget';
import { calcBootPayloadTokens } from './calcBootPayloadTokens';
import { genBootPayload } from './genBootPayload';
import { getAllBootSpecEntriesDropped } from './getAllBootSpecEntriesDropped';
import { getOneBootSourceFromSpecPath } from './getOneBootSourceFromSpecPath';

/**
 * .what = the verdict of the write-time budget check on one tool call
 */
export type BootBudgetVerdict =
  | { decision: 'allow'; reason: string }
  | { decision: 'unmeasured'; reason: string }
  | { decision: 'refuse'; refusal: BootBudgetRefusal; lines: string[] };

/**
 * .what = the verdict on one proposed write to a `.this` role's boot: allow, or refuse with the fix
 * .why = a role's boot.yml declares `budget.tokens`, and a boot past it fails every seat's stop
 *        check. the writer is the one seat that can cure it cheaply, while the file is open, so the
 *        refusal lands at the write rather than at a stop an hour later
 *
 * the refusals:
 *   - `orphan`  a .md.min under briefs/ with no .md beside it
 *   - `dropped` a boot.yml write that adds an entry the boot drops with no error
 *   - `breaks-boot` a write that leaves a boot the render refuses, where the disk boot renders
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
export const genBootBudgetVerdictOfWrite = async (
  input: {
    tool: string;
    toolInput: Record<string, unknown>;
    cwd: string;
  },
  context: { countTokens: BrainTokenCounter },
): Promise<BootBudgetVerdict> => {
  // only a write to a `.this` role's boot moves a boot
  if (!['Edit', 'Write', 'MultiEdit'].includes(input.tool))
    return { decision: 'allow', reason: 'not a write' };
  const filePath = input.toolInput.file_path;
  if (typeof filePath !== 'string' || !filePath)
    return { decision: 'allow', reason: 'no path' };
  const path = asBootBudgetWritePathAbsolute({ filePath, cwd: input.cwd });
  const target = asBootBudgetWriteTarget({ path });
  if (!target) return { decision: 'allow', reason: 'not a boot path' };
  const fileRel = relative(target.treeTop, path);

  // an orphan .md.min: a path test, no count
  const pathToSource = asBriefPathLessMin({ path });
  if (pathToSource !== path && !existsSync(pathToSource))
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
  const current = getFileContentOrNull({ path });
  const isNewFile = current === null;
  const proposed = asBootBudgetWriteProposed({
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

  // the boot the write would leave, against the budget it would leave; a boot the write would
  //   break is refused, and only a boot already broken on disk is left to the stop check
  const measured = await getOneBootPayloadOrRefusal({
    pathToSpec,
    treeTop: target.treeTop,
    overlay: new Map([[path, proposed]]),
  });
  if (measured.kind === 'refused') {
    const measuredDisk = await getOneBootPayloadOrRefusal({
      pathToSpec,
      treeTop: target.treeTop,
      overlay: new Map(),
    });
    if (measuredDisk.kind === 'refused')
      return { decision: 'unmeasured', reason: measured.reason };
    return asRefused({
      reason: 'breaks-boot',
      specRel: target.specRel,
      fileRel,
      bootRefusal: measured.reason,
    });
  }
  const payloadAfter = measured.payload;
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
  //   a disk spec the boot refuses had no boot to measure, so it counts as naught before
  const measuredBefore = await getOneBootPayloadOrRefusal({
    pathToSpec,
    treeTop: target.treeTop,
    overlay: new Map(),
  });
  const payloadBefore =
    measuredBefore.kind === 'measured' ? measuredBefore.payload : null;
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
 * .what = the boot the write would leave, or the refusal the boot raises over its own spec
 * .note = only a ConstraintError of the spec read or the render counts as a refusal; any other
 *   error is a defect of the check and throws, so the cli fails closed
 */
const getOneBootPayloadOrRefusal = async (input: {
  pathToSpec: string;
  treeTop: string;
  overlay: Map<string, string>;
}): Promise<
  | { kind: 'measured'; payload: Awaited<ReturnType<typeof genBootPayload>> }
  | { kind: 'refused'; reason: string }
> => {
  try {
    const source = getOneBootSourceFromSpecPath({
      pathToSpec: input.pathToSpec,
      cwd: input.treeTop,
    });
    const payload = await genBootPayload(
      { source, subjects: null },
      { overlay: input.overlay },
    );
    return { kind: 'measured', payload };
  } catch (error) {
    if (!(error instanceof ConstraintError)) throw error;
    return { kind: 'refused', reason: error.message.split('\n')[0] ?? '' };
  }
};

/**
 * .what = a refusal verdict with its stderr lines
 */
const asRefused = (refusal: BootBudgetRefusal): BootBudgetVerdict => ({
  decision: 'refuse',
  refusal,
  lines: asBootBudgetRefusalLines({ refusal }),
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
