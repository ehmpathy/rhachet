import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';

/**
 * .what = whether an invocation wrote to the journal, by its own name
 * .why = a report names a command that prints what it wrote, and only where there is aught to print
 *
 * .note = the words of a call and of a plain hook went to whoever ran it
 */
export const isMechRecordWordsKept = (input: {
  record: MechInvocationRecord;
}): boolean =>
  input.record.report !== null &&
  (/^(cron|sock):\/\//.test(input.record.invoked.trigg) ||
    input.record.report.around.box !== null);
