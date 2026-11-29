import type { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';
import type { MechLineKind } from '@src/domain.objects/MechLine';

import {
  asMechCostStatusOfLine,
  type MechCostStatus,
} from './asMechCostStatusOfLine';
import { asMechLedgerKey } from './asMechLedgerKey';
import type { MechRecordLine } from './asMechRecordLines';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';
import { getAllMechLedgerGrades } from './getAllMechLedgerGrades';
import { isMechFileSourceOfAuthor } from './isMechFileSourceOfAuthor';

/**
 * .what = what one role's lines of one kind come to, for `roles mech cost`
 *
 * .note = `counts` has every kind, zeros too; they sum to the role's lines
 * .note = `measured` counts lines with at least one run in the window; `over` counts measured
 *   lines whose ledger verdict is over, at `minRuns` runs or more
 */
export interface MechCostRole {
  label: string;
  counts: Record<MechCostStatus, number>;
  over: number;
  measured: number;
}

/**
 * .what = the tally of a list of kinds, every kind present
 */
const asCountsOfStatuses = (input: {
  statuses: MechCostStatus[];
}): Record<MechCostStatus, number> =>
  input.statuses.reduce(
    (counts, status) => ({ ...counts, [status]: counts[status] + 1 }),
    {
      run: 0,
      in: 0,
      quarantined: 0,
      retired: 0,
      external: 0,
      planned: 0,
      idle: 0,
      unwired: 0,
    },
  );

/**
 * .what = each role's lines of one kind, classified, measured, and judged
 * .why = `roles mech cost` answers "what does each role run, and which of it spends past its
 *   line?" from one read of the mech files, the compiled record, the markers, and the ledger
 *
 * .note = a hook line is wired where the compiled record has a rule for it: the record lists only
 *   lines a manifest rule binds
 * .note = `over` reuses the `roles mech ledger` verdict, so the two verbs never disagree on a line
 * .note = a role with no line of the kind is left out
 */
export const asMechCostRolesOfScene = (input: {
  mechFiles: MechFileOfRole[];
  recordLines: MechRecordLine[];
  keysQuarantined: Set<string>;
  entries: MechLedgerEntry[];
  kind: MechLineKind;
  minRuns: number;
}): MechCostRole[] => {
  const grades = getAllMechLedgerGrades({
    lines: input.recordLines,
    entries: input.entries,
  });

  return input.mechFiles.flatMap((mechFile): MechCostRole[] => {
    const lines = mechFile.file.lines.filter(
      (line) => line.kind === input.kind,
    );
    if (lines.length === 0) return [];

    // each line, by its wire, its marker, and its grade
    const judged = lines.map((line) => {
      const recordLine = input.recordLines.find(
        (one) =>
          one.lineName === line.name &&
          isMechFileSourceOfAuthor({ mechFile, author: one.author }),
      );
      const key =
        recordLine?.key ??
        asMechLedgerKey({
          author: `repo=${mechFile.repoSlug}/role=${mechFile.roleSlug}`,
          lineName: line.name,
        });
      const grade = recordLine
        ? grades.find((one) => one.line.key === recordLine.key)
        : undefined;
      return {
        status: asMechCostStatusOfLine({
          line,
          isWired: !!recordLine,
          isQuarantined: input.keysQuarantined.has(key),
        }),
        isMeasured: (grade?.runs ?? 0) > 0,
        isOver:
          !!grade &&
          grade.runs >= input.minRuns &&
          grade.verdict.startsWith('over'),
      };
    });

    // the tally
    return [
      {
        label: `${mechFile.repoSlug}/${mechFile.roleSlug}`,
        counts: asCountsOfStatuses({
          statuses: judged.map((one) => one.status),
        }),
        over: judged.filter((one) => one.isOver).length,
        measured: judged.filter((one) => one.isMeasured).length,
      },
    ];
  });
};
