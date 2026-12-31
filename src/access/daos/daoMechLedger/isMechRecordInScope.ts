import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import type { MechScope } from '@src/domain.objects/mech/MechScope';

/**
 * .what = whether a record is of the worktree that is asked for; each is, where the whole grove is
 *
 * .note = a path too long for a record is there by its hash
 */
export const isMechRecordInScope = (input: {
  record: Pick<MechLedgerRecord, 'tree'>;
  scope: MechScope;
}): boolean => {
  const { record, scope } = input;
  return (
    scope.kind === 'grove' ||
    record.tree === scope.tree ||
    record.tree === scope.tree8
  );
};
