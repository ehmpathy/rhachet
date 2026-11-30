import { BOOT_DRIFT_CARRY_LINES_MAX } from '@src/domain.operations/boot/BOOT_DRIFT_CARRY_LINES_MAX';

import { BOOT_DRIFT_NUDGE_LINES } from './BOOT_DRIFT_NUDGE_LINES';
import { CLONE_BOOT_REBOOT_LINE } from './CLONE_BOOT_REBOOT_LINE';
import type { CloneBootDrift } from './CloneBootDrift';
import { isBootDriftOverThreshold } from './isBootDriftOverThreshold';

/**
 * .what = the tree a human reads for one clone's boot drift
 * .why = one shape for the inspector (`--of`) and the onStop notice, so the two read alike
 *
 * .note = `for = nudge` is the onStop notice: it reaches the human who watches the clone's
 *         session (a hook `systemMessage`), never the clone itself, which cannot reliably compact
 *         itself. `for = inspect` speaks to an editor or an enroller. both name one cure: a reboot
 *         (`REBOOT_LINE`)
 * .note = each line says a fact and its consequence in plain words; no line asks the reader to
 *         decode a term the readout never defined
 * .note = the copy never says the drift loaded: it reads disk, and cannot see the clone's memory
 */
export const asCloneBootDriftLines = (input: {
  for: 'nudge' | 'inspect';
  address: string;
  drift: CloneBootDrift;
}): string[] => {
  const header = `😶 boot drift of ${input.address}`;

  // no copy of its boot: say why, and what that means for it
  if (input.drift.kind === 'unrecorded')
    return [
      header,
      '   ├─ rhachet has no copy of the boot this clone booted on: it was resumed, or enrolled before rhachet kept one',
      '   ├─ so rhachet cannot compute its drift, and no boot change reaches it, not even at a compaction',
      REBOOT_LINE,
    ];

  // no drift: the clone booted on the current boot
  const bootedLine = `   ├─ booted on = ${input.drift.booted}`;
  if (input.drift.kind === 'current')
    return [
      header,
      bootedLine,
      '   └─ it booted on the current boot, so it has no drift',
    ];

  // the drift, in its counts and size
  const { counts } = input.drift;
  const briefs = counts.changed + counts.added + counts.removed;
  const parts = [
    counts.changed ? `${counts.changed} changed` : null,
    counts.added ? `${counts.added} added` : null,
    counts.removed ? `${counts.removed} removed` : null,
  ].filter((part): part is string => part !== null);
  // .note = with no brief changed, the outside change is the whole change, so the briefs line says
  //   it and the `also` line stays silent; `also` speaks only beside a brief change
  const briefsLine = (() => {
    if (briefs > 0)
      return `${briefs} brief${briefs === 1 ? ' differs' : 's differ'} from the boot it booted on (${parts.join(', ')})`;
    if (input.drift.outside)
      return 'no brief differs; the boot changed outside the briefs, and the drift file cannot carry that part';
    return 'no brief differs; only whitespace or order changed';
  })();
  const isOver = isBootDriftOverThreshold({ lines: input.drift.lines });
  const sizeLine = `the drift file is ${input.drift.lines} lines, ${isOver ? 'over' : 'under'} the ${BOOT_DRIFT_NUDGE_LINES} line threshold`;
  const outsideLines =
    input.drift.outside && briefs > 0
      ? [
          '   ├─ the boot also changed outside the briefs; the drift file cannot carry that part',
        ]
      : [];
  const compactLine =
    '   ├─ at its next compaction the clone loads the drift file; its system prompt still has the old briefs';

  // past the cap, the drift file carries no brief: a compaction loads none of it
  const capLine = `the drift is over the ${BOOT_DRIFT_CARRY_LINES_MAX} line cap, so the drift file has no brief and a compaction loads none of it`;
  if (input.drift.capped && input.for === 'nudge')
    return [
      header,
      `   ├─ ${briefsLine}`,
      `   ├─ ${sizeLine}`,
      `   ├─ ${capLine}`,
      REBOOT_LINE,
    ];
  if (input.drift.capped)
    return [
      header,
      bootedLine,
      `   ├─ drift = ${input.drift.drift}`,
      `   ├─ ${briefsLine}`,
      `   ├─ ${sizeLine}`,
      `   ├─ ${capLine}`,
      REBOOT_LINE,
    ];

  // a change outside the briefs alone: the drift file carries no brief, so a compaction loads none
  const isOutsideOnly = input.drift.outside && briefs === 0;
  if (isOutsideOnly && input.for === 'nudge')
    return [header, `   ├─ ${briefsLine}`, `   ├─ ${sizeLine}`, REBOOT_LINE];
  if (isOutsideOnly)
    return [
      header,
      bootedLine,
      `   ├─ drift = ${input.drift.drift}`,
      `   ├─ ${briefsLine}`,
      `   ├─ ${sizeLine}`,
      REBOOT_LINE,
    ];

  // the notice: to the human who watches the clone, with its one cure
  if (input.for === 'nudge')
    return [
      header,
      `   ├─ ${briefsLine}`,
      `   ├─ ${sizeLine}`,
      ...outsideLines,
      compactLine,
      REBOOT_LINE,
    ];

  // the inspector: to an editor or an enroller, with its one cure
  return [
    header,
    bootedLine,
    `   ├─ drift = ${input.drift.drift}`,
    `   ├─ ${briefsLine}`,
    `   ├─ ${sizeLine}`,
    ...outsideLines,
    compactLine,
    REBOOT_LINE,
  ];
};

const REBOOT_LINE: string = CLONE_BOOT_REBOOT_LINE;
