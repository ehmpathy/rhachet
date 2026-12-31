import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import { asMechFigureText } from '@src/domain.operations/mech/invocation/asMechFigureText';
import { asMechInvokerText } from '@src/domain.operations/mech/quarantine/asMechInvokerText';
import { asCountText } from '@src/utils/asCountText';

import { asMechOutcomeWords } from './asMechOutcomeWords';

/**
 * .what = one record as one line that a person reads: when, what, who, how it went, and what it used
 * .why = whoever watches a change land reads a line per invocation, and picks the odd one out by eye
 *
 * .note = a tick, an event, and a keeper's call end with their own name, since the journal has their words
 */
export const asMechLedgerLine = (input: {
  record: MechLedgerRecord;
}): string => {
  const { record } = input;
  const at = record.occurredAt.replace(/\.\d+Z$/, 'Z');
  if (record.kind === 'invocation')
    return [at, ...asPartsOfInvocation({ record })].join(' · ');
  if (record.kind === 'keeper-stop')
    return [
      at,
      record.invoked.skill,
      record.invoked.trigg,
      'strike' in record
        ? `what it kept up was struck, on ${record.strike.key}`
        : `what it kept up was ended, by ${record.cause}`,
    ].join(' · ');
  if (record.kind === 'quarantine')
    return [
      at,
      record.order.skill ?? 'every skill',
      record.order.trigg ?? 'every trigg',
      `quarantine ${record.act}, by ${asMechInvokerText({ by: record.by })}`,
    ].join(' · ');
  if (record.kind === 'ticks-missed')
    return [
      at,
      record.invoked.skill,
      record.invoked.trigg,
      `${asCountText({ count: record.missed, of: 'tick' })} missed, by ${record.cause}`,
    ].join(' · ');
  if (record.kind === 'event-refused')
    return [
      at,
      ...(record.invoked ? [record.invoked.skill] : []),
      record.trigg,
      `an event was refused, by ${record.cause}`,
    ].join(' · ');
  return [at, `rhachet's own ${record.task}`].join(' · ');
};

const asPartsOfInvocation = (input: {
  record: MechInvocationRecord;
}): string[] => {
  const { record } = input;
  const { invoked, invoker, outcome, strike, report } = record;
  const used = report?.used;
  const depth = used?.proc.depth.max ?? null;
  const ram = used?.iron.ram.size.max ?? null;
  return [
    invoked.skill,
    invoked.trigg,
    ...(invoker.clone === null ? [] : [asMechInvokerText({ by: invoker })]),
    ...asMechOutcomeWords({ outcome }),
    ...(strike === null
      ? []
      : [
          strike.kind === 'orphan'
            ? `struck, since it left ${report?.cleanup.left.join(', ') || 'a process'} alive`
            : `struck, on ${strike.key}`,
        ]),
    ...(used?.time.cpu
      ? [`cpu ${asMechFigureText({ figure: used.time.cpu })}`]
      : outcome.how === 'refused'
        ? []
        : ['no figure of its cost']),
    ...(used?.time.wall
      ? [`wall ${asMechFigureText({ figure: used.time.wall })}`]
      : []),
    ...(ram === null ? [] : [`ram ${asMechFigureText({ figure: ram })}`]),
    ...(depth === null ? [] : [`depth ${asMechFigureText({ figure: depth })}`]),
    ...(isWordsKept({ record }) ? [record.slug] : []),
  ];
};

/**
 * .what = whether an invocation wrote to the journal, by its own name
 *
 * .note = the words of a call and of a plain hook went to whoever ran it
 */
export const isWordsKept = (input: { record: MechInvocationRecord }): boolean =>
  input.record.report !== null &&
  (/^(cron|sock):\/\//.test(input.record.invoked.trigg) ||
    input.record.report.around.box !== null);
