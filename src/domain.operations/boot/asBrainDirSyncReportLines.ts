import { asCountPhrase } from '@src/utils/asCountPhrase';

import { basename, dirname } from 'node:path';
import { asBootDriftFaultRow } from './asBootDriftFaultRow';
import { asBootDriftFaultsOfSync } from './asBootDriftFaultsOfSync';
import { asBrainDirBootScopeLabel } from './asBrainDirBootScopeLabel';
import {
  asBrainDirLayoutReportGroups,
  type BrainDirReportGroup,
} from './asBrainDirLayoutReportGroups';
import { asBrainDirReportGroupLines } from './asBrainDirReportGroupLines';
import type { BrainDirBootRender } from './BrainDirBootRender';
import type {
  BrainDirSyncSettingsReplaced,
  BrainDirSyncSymlink,
} from './BrainDirLayoutOutcome';
import { BRAIN_DIR_BOOT_FILENAMES } from './constants';

/**
 * .what = the treestruct report for ONE brain dir sync: what moved, what was dropped,
 *         whether the link was made, which real settings files became arrows, and whether
 *         the corpus was created or upgraded
 *
 * .why = every adjacent section of this stdout is a treestruct (`📚 link role`,
 *   `🔭 search for linked roles`, `🪝 apply hooks`). a bare one-liner wedged between two
 *   trees reads as debug chatter rather than as a report, so a human skims past the one
 *   part of the output that says their `.claude` MOVED
 *   (`rule.require.treestruct-output`).
 *
 * .note = a no-op emits NAUGHT, with one exception. a sync that moved naught, linked naught
 *   and re-rendered an identical corpus has no news, and success is not news. the exception
 *   is an actor whose clones hold clone boots: its `drift` branch always answers, `no change`
 *   included, since an editor's question after an edit is whether its live clones got it.
 *   the failure path is loud elsewhere — `asBrainDirBootFailureLines` plus a nonzero exit.
 *
 * .note = the glyph is 🧠, the domain-root glyph for a brain (`define.rhachet.v3`). a
 *   brain dir is that same concept at a smaller grain, never a second concept, so it
 *   reuses the glyph rather than coins one.
 */
export const asBrainDirSyncReportLines = (input: {
  render: BrainDirBootRender;
  symlink: BrainDirSyncSymlink | null;
  settingsReplaced: BrainDirSyncSettingsReplaced[];
  excludesDropped: string[];
  repoActorBrainDirRel: string;
  isManifestRepo: boolean;
}): string[] => {
  const { render, isManifestRepo } = input;

  // what this sync's own layout step did — the same groups the layout step's report draws
  const groups: BrainDirReportGroup[] = asBrainDirLayoutReportGroups({
    symlink: input.symlink,
    settingsReplaced: input.settingsReplaced,
    excludesDropped: input.excludesDropped,
    repoActorBrainDirRel: input.repoActorBrainDirRel,
  });

  // whether the layout step itself has news — the corpus alone, re-rendered, is none
  const hasLayoutNews = groups.length > 0;

  // the drift: whether the live clones of this actor get the change, at their next compaction.
  //   an actor with no clone that holds a clone boot has no clone to tell; one with some always
  //   answers, "no change" included, and a fault always shows
  const drift = render.drift;
  const driftFaults = asBootDriftFaultsOfSync({ render });
  const isDriftNews =
    drift !== null && (drift.clones.length > 0 || driftFaults.length > 0);

  // the corpus. `created` and `changed` are different facts to a human: one says a
  //   brain dir is new, the other says a live one just changed under its clones. a
  //   byte-identical re-render is neither, so it gets no row — save beside a drift, which
  //   names the boot its clones were told of
  //   .note = `changed — now N`, never `upgraded — N`: a change may add roles or remove them, and
  //     N is the total the corpus holds now, not the count that moved
  //   .note = a live corpus whose last role left reads `emptied`, never `changed — now 0 roles`
  //   .note = with no manifest the row keeps main's words, `upgraded — N`, so an absent
  //     actors.yml keeps today's output byte for byte (case=5)
  const roleWord = render.stats.roles === 1 ? 'role' : 'roles';
  const isEmptied = !render.bootMdCreated && render.stats.roles === 0;
  const corpusRow = (() => {
    if (render.bootMdCreated)
      return `created — ${render.stats.roles} ${roleWord}`;
    if (!isManifestRepo) return `upgraded — ${render.stats.roles} ${roleWord}`;
    if (isEmptied) return 'emptied — 0 roles';
    return `changed — now ${render.stats.roles} ${roleWord}`;
  })();
  if (render.bootMdChanged || isDriftNews)
    groups.push({
      label: BRAIN_DIR_BOOT_FILENAMES.bootMd,
      rows: [corpusRow],
    });

  // the file the brain takes this boot up by, named where it lands or goes
  //   .note = a re-render with new bytes rides along only where the boot.md group prints
  const brainFile = render.brainFile;
  const brainFileLines =
    brainFile === null
      ? []
      : [
          ...(brainFile.kind === 'CREATED'
            ? ['created — a plain claude boots from this']
            : brainFile.kind === 'DROPPED'
              ? ['dropped — no ambient role is left']
              : brainFile.kind === 'UPGRADED' &&
                  (render.bootMdChanged || isDriftNews)
                ? ['upgraded — the boot changed']
                : []),
          // a value of a human's that was replaced is never silent; the command alone, each line short
          ...(brainFile.replaced === null
            ? []
            : [
                `agent ${brainFile.replaced} replaced by ${basename(brainFile.path, '.md')}`,
                'rhachet owns the agent key while roles exist',
                'to use yours for one session, run',
                `claude --agent ${brainFile.replaced}`,
              ]),
        ];
  if (brainFile !== null && brainFileLines.length)
    groups.push({
      label: `${basename(dirname(brainFile.path))}/${basename(brainFile.path)}`,
      rows: brainFileLines,
    });
  const isNewsOfBrainFile =
    brainFile !== null &&
    (brainFile.kind === 'CREATED' ||
      brainFile.kind === 'DROPPED' ||
      brainFile.replaced !== null);

  // a reset is never silent (S11): the human's hand edits were dropped, and they learn
  //   it here rather than by a later diff
  if (render.agentsMdReset)
    groups.push({
      label: BRAIN_DIR_BOOT_FILENAMES.agentsMd,
      rows: ['reset — hand edits dropped; rhachet owns this file'],
    });

  // the drift group, after the corpus row it speaks of
  //   .note = deliberate mutation: `groups` is this render's local accumulator, as for each group above
  if (drift && isDriftNews)
    groups.push({
      label: 'drift',
      rows: [
        ...(drift.rewritten.length > 0
          ? [
              asCountPhrase({
                count: drift.rewritten.length,
                one: 'clone had its drift file updated to this boot; it loads that file at its next compaction',
                many: 'clones had their drift file updated to this boot; each loads its file at its next compaction',
              }),
            ]
          : []),
        ...(drift.rewritten.length === 0 && driftFaults.length === 0
          ? ['no change']
          : []),
        ...driftFaults.map((fault) => asBootDriftFaultRow({ fault })),
      ],
    });

  // a corpus that merely re-rendered, with no migration, no link change, no reset and no drift,
  //   is no news. under `.agent/actors.yml`, a corpus whose bytes changed is news: a manifest
  //   edit just moved the roleset every clone of this actor boots. with no manifest a re-render
  //   alone is the daily brief edit, news only on a created corpus, so an absent actors.yml
  //   keeps today's output (the wish)
  const isNewsOfCorpus =
    render.bootMdCreated || (isManifestRepo && render.bootMdChanged);
  const isNews =
    hasLayoutNews ||
    isNewsOfCorpus ||
    isNewsOfBrainFile ||
    render.agentsMdReset ||
    isDriftNews;
  if (!isNews) return [];

  return [
    `🧠 ${asBrainDirBootScopeLabel({ scope: render.scope })}`,
    ...asBrainDirReportGroupLines({ groups }),
  ];
};
