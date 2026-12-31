import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';

/**
 * .what = each word that says how a record came to be: its cause, how it ended, the key it broke
 * .why = `ledger --cause <word>` takes any word that a message or a line of the ledger printed, so no one
 *   has to know which field has it
 */
export const asMechRecordCauses = (input: {
  record: MechLedgerRecord;
}): string[] => {
  const { record } = input;
  if (record.kind === 'invocation') {
    const { outcome, strike } = record;
    return [
      outcome.how,
      outcome.watch,
      ...('cause' in outcome ? [outcome.cause] : []),
      ...(outcome.how === 'ended'
        ? [`exit ${outcome.exit}`, ...(outcome.loss ? [outcome.loss] : [])]
        : []),
      ...(strike
        ? ['struck', strike.kind === 'orphan' ? 'orphan' : strike.key]
        : []),
    ];
  }
  if (record.kind === 'keeper-stop')
    return 'strike' in record ? ['struck', record.strike.key] : [record.cause];
  if (record.kind === 'quarantine') return [record.act];
  if (record.kind === 'upkeep') return [record.task];
  return [record.cause];
};
