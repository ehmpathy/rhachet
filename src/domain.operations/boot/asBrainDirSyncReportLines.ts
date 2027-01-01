import { asCountPhrase } from '@src/utils/asCountPhrase';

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
import { BRAIN_DIR_AMBIENT_AGENT, BRAIN_DIR_BOOT_FILENAMES } from './constants';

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

  // the agent a plain `claude` boots from: named where it lands or goes, so a human sees the want
  //   reach their repo. new bytes of a re-render ride along only where the boot.md group prints
  const ambientAgentLine = (() => {
    const kind = render.ambientAgent.kind;
    if (kind === 'CREATED') return 'created — a plain claude boots from this';
    if (kind === 'DROPPED') return 'dropped — no ambient role is left';
    if (kind === 'UPGRADED' && (render.bootMdChanged || isDriftNews))
      return 'upgraded';
    return null;
  })();
  // an `agent` value of a human's that the render replaced is never silent: the human learns
  //   it here, with the flag that brings it back for one session
  const agentReplaced = render.ambientAgent.agentReplaced;
  // each line stays short: what went, by what, why, and the command alone on its own line
  const agentReplacedLines =
    agentReplaced === null
      ? []
      : [
          `agent ${agentReplaced} replaced by ${BRAIN_DIR_AMBIENT_AGENT.name}`,
          'rhachet owns the agent key while roles exist',
          'to use yours for one session, run',
          `claude --agent ${agentReplaced}`,
        ];
  const ambientAgentLines = [
    ...(ambientAgentLine === null ? [] : [ambientAgentLine]),
    ...agentReplacedLines,
  ];
  if (ambientAgentLines.length)
    groups.push({
      label: `${BRAIN_DIR_AMBIENT_AGENT.dir}/${BRAIN_DIR_AMBIENT_AGENT.file}`,
      rows: ambientAgentLines,
    });
  const isNewsOfAmbientAgent =
    render.ambientAgent.kind === 'CREATED' ||
    render.ambientAgent.kind === 'DROPPED' ||
    agentReplaced !== null;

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
    isNewsOfAmbientAgent ||
    render.agentsMdReset ||
    isDriftNews;
  if (!isNews) return [];

  return [
    `🧠 ${asBrainDirBootScopeLabel({ scope: render.scope })}`,
    ...asBrainDirReportGroupLines({ groups }),
  ];
};
