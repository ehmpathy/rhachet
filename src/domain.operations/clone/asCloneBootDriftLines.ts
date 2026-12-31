import { BOOT_DRIFT_CARRY_LINES_MAX } from '@src/domain.operations/boot/BOOT_DRIFT_CARRY_LINES_MAX';

import { BOOT_DRIFT_NUDGE_LINES } from './BOOT_DRIFT_NUDGE_LINES';
import { CLONE_BOOT_REBOOT_LINE } from './CLONE_BOOT_REBOOT_LINE';
import type { CloneBootDrift } from './CloneBootDrift';
import { isBootDriftOverThreshold } from './isBootDriftOverThreshold';

/**
 * .what = the tree a human or a clone reads for one clone's boot drift
 * .why = one shape for the inspector (`--of`) and the onStop notice, so the two read alike
 *
 * .note = `for = nudge` is the onStop notice: it reaches the human who watches the clone's
 *         session (a hook `systemMessage`), never the clone itself, so its reader is always
 *         another. `for = inspect` speaks to whoever ran it: the inspected clone (`self`), or an
 *         editor, an enroller, or a supervisor clone (`other`)
 * .note = where a compaction loads a brief, the copy names a compaction above the reboot: the
 *         inspected clone reads `@self` bare; any other reader reads the concrete address first,
 *         and `@self` only scoped "from inside it", since `@self` pasted by another reader would
 *         compact that reader. where a compaction loads none of the change (capped, outside-only,
 *         unrecorded), the reboot is the one cure
 * .note = each line says a fact and its consequence in plain words; no line asks the reader to
 *         decode a term the readout never defined
 * .note = the copy never says the drift loaded: it reads disk, and cannot see the clone's memory
 */
export const asCloneBootDriftLines = (
  input: ({ for: 'nudge' } | { for: 'inspect'; reader: 'self' | 'other' }) & {
    address: string;
    drift: CloneBootDrift;
  },
): string[] => {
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
  // a compaction loads the drift file only where a brief differs; a whitespace-only drift carries none
  const compactLines =
    briefs > 0
      ? [
          '   ├─ at its next compaction the clone loads the drift file; its system prompt still has the old briefs',
        ]
      : [];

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

  // a compaction cure, by reader, only where a brief differs and so a compaction loads one
  const reader = input.for === 'inspect' ? input.reader : 'other';
  const compactCureLines =
    briefs > 0 ? asCompactCureLines({ reader, address: input.address }) : [];

  // the notice: to the human who watches the clone
  if (input.for === 'nudge')
    return [
      header,
      `   ├─ ${briefsLine}`,
      `   ├─ ${sizeLine}`,
      ...outsideLines,
      ...compactLines,
      ...compactCureLines,
      REBOOT_LINE,
    ];

  // the inspector: to the clone itself, an editor, an enroller, or a supervisor
  return [
    header,
    bootedLine,
    `   ├─ drift = ${input.drift.drift}`,
    `   ├─ ${briefsLine}`,
    `   ├─ ${sizeLine}`,
    ...outsideLines,
    ...compactLines,
    ...compactCureLines,
    REBOOT_LINE,
  ];
};

/**
 * .what = the cure a compaction offers, worded for its reader
 * .why = `@self` names the reader's own clone: bare only to the inspected clone; to any other
 *   reader the concrete address leads, so a paste compacts the right clone
 */
const asCompactCureLines = (input: {
  reader: 'self' | 'other';
  address: string;
}): string[] => {
  if (input.reader === 'self')
    return [
      '   ├─ to take it now, this clone runs `rhx clone say @self --what /compact`',
    ];
  return [
    '   ├─ to take it now, compact it',
    `   │  ├─ \`rhx clone say ${input.address} --what /compact\`, from any shell`,
    '   │  ├─ `/compact`, in its session',
    '   │  └─ `rhx clone say @self --what /compact`, from inside it',
  ];
};

const REBOOT_LINE: string = CLONE_BOOT_REBOOT_LINE;
