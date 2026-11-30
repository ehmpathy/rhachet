import { asBootContentHash } from './asBootContentHash';
import { asBootPartition } from './asBootPartition';
import { BOOT_DRIFT_CARRY_LINES_MAX } from './BOOT_DRIFT_CARRY_LINES_MAX';
import type { BootDeltaCounts } from './BootDeltaCounts';

/**
 * .what = the drift of a boot since a clone booted: each block changed, added, or left, plus any
 *         change outside the blocks, rendered as the markdown a clone reads beside the boot it
 *         booted with
 * .why = a clone's system prompt has the boot it booted with, recorded once, so a later boot
 *        edit cannot reach it there. the delta rides the clone's own `CLAUDE.md`, which claude
 *        re-reads at compaction: a live clone takes the edit with its conversation kept, while the
 *        boot itself stays the cached prefix every clone of the role set shares
 *
 * .note = `drift` is the delta's own content hash, stated on the delta's first lines, so a clone,
 *         its enroller, or an inspector can check whether a compacted clone holds it
 * .note = `lines` is the delta's size, the figure the drift nudge compares to its threshold
 * .note = past `BOOT_DRIFT_CARRY_LINES_MAX`, `markdown` is a stub that names the drift and says to
 *         reboot; `drift` and `lines` still describe the whole delta, so the nudge still fires,
 *         and `capped` says so, so the readout names a reboot as the one cure
 * .note = a byte change never yields `markdown: null`: a change outside every block, or in
 *         whitespace or order alone, renders the `## outside the briefs` section, whose cure is a
 *         reboot
 */
export const asBootDelta = (input: {
  bootOfClone: string;
  bootCurrent: string;
}): {
  markdown: string | null;
  drift: string | null;
  lines: number;
  counts: BootDeltaCounts;
  outside: boolean;
  capped: boolean;
} => {
  // identical bytes: no drift, known before any parse (the stop hook of every current clone)
  if (input.bootOfClone === input.bootCurrent)
    return {
      markdown: null,
      drift: null,
      lines: 0,
      counts: { changed: 0, added: 0, removed: 0 },
      outside: false,
      capped: false,
    };

  // parse each boot once, into its blocks and its residual
  const partOfClone = asBootPartition({ corpus: input.bootOfClone });
  const partCurrent = asBootPartition({ corpus: input.bootCurrent });

  // index both boots by block key
  const blocksOfClone = new Map(
    partOfClone.blocks.map((block) => [block.key, block.text]),
  );
  const blocksCurrent = partCurrent.blocks;
  const keysCurrent = new Set(blocksCurrent.map((block) => block.key));

  // sort each current block: changed or added; then the clone's blocks now absent
  const changed = blocksCurrent.filter(
    (block) =>
      blocksOfClone.has(block.key) &&
      blocksOfClone.get(block.key) !== block.text,
  );
  const added = blocksCurrent.filter((block) => !blocksOfClone.has(block.key));
  const removed = [...blocksOfClone.keys()].filter(
    (key) => !keysCurrent.has(key),
  );
  const counts = {
    changed: changed.length,
    added: added.length,
    removed: removed.length,
  };

  // the text outside every block: lines the current boot gained there, and how many it lost
  const residualOfClone = new Set(partOfClone.residual);
  const residualCurrent = new Set(partCurrent.residual);
  const residualGained = partCurrent.residual.filter(
    (line) => !residualOfClone.has(line),
  );
  const residualLost = partOfClone.residual.filter(
    (line) => !residualCurrent.has(line),
  );
  const residualMoved = residualGained.length + residualLost.length > 0;

  // a byte change no block and no residual line names: whitespace or order only, still drift
  const isBlockDriftAbsent =
    changed.length + added.length + removed.length === 0;
  const isShapeOnly =
    isBlockDriftAbsent &&
    !residualMoved &&
    input.bootOfClone !== input.bootCurrent;
  // a block's close tag left in the residual means a brief quoted one at a line start: a block
  // above may be cut short, so its carried text cannot be trusted to stand for the whole brief
  // (a wrapper's close, such as `</also>`, names no block tag and is plain residual)
  const blockCloseTags = new Set(
    partCurrent.blocks.map((block) => `</${block.tag}>`),
  );
  const isBlockCutShort =
    !isBlockDriftAbsent &&
    partCurrent.residual.some((line) => blockCloseTags.has(line));
  const outside = residualMoved || isShapeOnly || isBlockCutShort;
  const outsideReason = (() => {
    if (isShapeOnly)
      return 'the boot changed only in whitespace or order, which no brief above can carry. only a reboot loads it.';
    if (residualMoved)
      return 'the boot changed outside the briefs, which no brief above can carry. only a reboot loads it.';
    return 'a brief quotes a close tag at a line start, so a brief above may be cut short. only a reboot loads the whole boot.';
  })();

  // no drift: naught to carry
  if (isBlockDriftAbsent && !outside)
    return {
      markdown: null,
      drift: null,
      lines: 0,
      counts,
      outside,
      capped: false,
    };

  // the body: one section per kind
  const body = [
    ...(changed.length
      ? ['## changed', '', ...changed.map((block) => `${block.text}\n`)]
      : []),
    ...(added.length
      ? ['## added', '', ...added.map((block) => `${block.text}\n`)]
      : []),
    ...(removed.length
      ? ['## removed', '', ...removed.map((key) => `- ${key}`), '']
      : []),
    ...(outside
      ? [
          '## outside the briefs',
          '',
          outsideReason,
          ...(residualGained.length
            ? ['', '```', ...residualGained, '```']
            : []),
          ...(residualLost.length
            ? [
                '',
                `${residualLost.length} line(s) outside the briefs were removed.`,
              ]
            : []),
          '',
        ]
      : []),
  ]
    .join('\n')
    .trimEnd();

  // the lead names the drift, so a clone can say which drift it holds
  const drift = asBootContentHash({ bytes: body });
  const lead = [
    '# boot drift since this clone booted',
    '',
    `drift = ${drift}`,
    '',
  ];
  const markdown = [
    ...lead,
    'your system prompt has the boot as it was when you booted. the boot has changed since.',
    'each brief below replaces the brief of the same path in your system prompt; a brief',
    'listed as removed no longer boots. asked which boot drift you have, name the drift above.',
    '',
    body,
    '',
  ].join('\n');
  const lines = markdown.split('\n').length - 1; // the markdown ends in a newline, which opens no line

  // past the cap, carry a stub: a compaction would spend its headroom on a drift this large
  if (lines > BOOT_DRIFT_CARRY_LINES_MAX)
    return {
      markdown: [
        ...lead,
        `the boot has changed since you booted, by ${lines} lines, over the ${BOOT_DRIFT_CARRY_LINES_MAX} line cap a compaction carries.`,
        'so this file carries no brief: only a reboot loads the current boot, whole, from the shared cache.',
        '',
      ].join('\n'),
      drift,
      lines,
      counts,
      outside,
      capped: true,
    };
  return { markdown, drift, lines, counts, outside, capped: false };
};
