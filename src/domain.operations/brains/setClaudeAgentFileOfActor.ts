import type { BrainDirBrainFile } from '@src/domain.operations/boot/BrainDirBootRender';
import { BRAIN_DIR_BOOT_FILENAMES } from '@src/domain.operations/boot/constants';
import { withRepoMutex } from '@src/infra/lock/withRepoMutex';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { asClaudeAgentFileContent } from './asClaudeAgentFileContent';
import { asClaudeAgentName } from './asClaudeAgentName';
import { asSettingsRecord } from './asSettingsRecord';
import { asSettingsWithClaudeAgent } from './asSettingsWithClaudeAgent';
import { asSettingsWithoutClaudeAgent } from './asSettingsWithoutClaudeAgent';
import {
  CLAUDE_AGENT_DIR,
  CLAUDE_AGENT_RENDERED_MARKER,
} from './claudeAgentConstants';
import {
  CLAUDE_SETTINGS_FILENAMES,
  readClaudeCodeSettings,
  writeClaudeCodeSettings,
} from './claudeCodeSettings';

/**
 * .what = an actor's boot, in claude's agent format, in the actor's own brain dir, with the
 *         settings that make it the default for a plain `claude`
 * .why = a plain `claude` at the repo root is a session of the repo actor and has no
 *        `--system-prompt-file`. an agent's prompt replaces the default system prompt, and the
 *        `agent` key makes it the default, so the actor's briefs reach the session with no enroll
 *        (define.invariant.brain-config-grove-vs-repo)
 *
 * .note = one op for every actor dir (define.brain-dir-layout-is-one-for-every-actor): the repo
 *   actor differs only in the reach path of its dir, never in what it contains. the name comes from
 *   the actor (`asClaudeAgentName`)
 * .note = the file and the keys land together, in one op, under one mutex: a key with no file would
 *   start a plain session with no boot, and a concurrent render must never split the two
 * .note = no roles means no boot to deliver, so the file and the keys go; an empty body never
 *   replaces claude's default prompt
 * .note = a clone boots from `--system-prompt-file`, never from the key (the flag wins, measured),
 *   so the file in its own dir is inert for it. the deny keeps it off the subagent list
 * .note = a file under `agents/` that rhachet did not render is a human's, and is never written
 *   over or removed: it is set aside (kind KEPT), no key points at it, and the words say so. it
 *   never throws, since a file a clone can move is content (`rule.forbid.content-checks-that-halt-enroll`)
 * .note = a `permissions.deny` entry of a human's stays; an `agent` value of a human's is
 *   replaced while roles exist and kept when the roles go
 */
export const setClaudeAgentFileOfActor = async (input: {
  repoPath: string;
  brainDir: string;
  actorExid: string;
  hasRoles: boolean;
}): Promise<ClaudeAgentFileOutcome> => {
  const outcome = await setClaudeAgentFileAndKeys(input);
  return { ...outcome, ...asClaudeAgentReportParts({ outcome }) };
};

/** the write itself, before the words a report or a receipt says of it */
type ClaudeAgentFileWrite = {
  path: string;
  kind: 'CREATED' | 'UPGRADED' | 'UNCHANGED' | 'DROPPED' | 'ABSENT' | 'KEPT';
  /** the `agent` value of a human's that this write replaced, else null */
  replaced: string | null;
};

/**
 * .what = the write, plus claude's own words for it, so a generic report prints them as they come
 * .note = `receipt` is the one 👉 line of a file of a human's that was kept, else null
 */
export type ClaudeAgentFileOutcome = ClaudeAgentFileWrite &
  ReturnType<typeof asClaudeAgentReportParts>;

const asClaudeAgentReportParts = (input: {
  outcome: ClaudeAgentFileWrite;
}): BrainDirBrainFile & { receipt: string | null } => {
  const { path, kind, replaced } = input.outcome;
  const label = `${basename(dirname(path))}/${basename(path)}`;
  const lines = [
    ...(kind === 'CREATED' ? ['created — a plain claude boots from this'] : []),
    ...(kind === 'DROPPED' ? ['dropped — no ambient role is left'] : []),
    ...(kind === 'KEPT'
      ? [
          'kept — it is a file of yours',
          'no agent key points at it',
          'to boot a plain claude from the actor,',
          'move your file to another name, then run',
          'rhx init',
        ]
      : []),
    // a value of a human's that was replaced is never silent; the command alone, each line short
    ...(replaced === null
      ? []
      : [
          `agent ${replaced} replaced by ${basename(path, '.md')}`,
          'rhachet owns the agent key while roles exist',
          'to use yours for one session, run',
          `claude --agent ${replaced}`,
        ]),
  ];
  return {
    label,
    lines,
    // a re-render with new bytes rides along only where the boot.md group prints
    linesOnBootChange:
      kind === 'UPGRADED' ? ['upgraded — the boot changed'] : [],
    isNews: lines.length > 0,
    receipt:
      kind === 'KEPT'
        ? [
            `👉 ${label} is a file of yours`,
            '   ├─ it is kept, and no agent key points at it',
            '   ├─ a plain claude boots no roles until it has another name',
            '   ├─ to give it one, move your file, then run',
            '   └─ rhx init',
          ].join('\n')
        : null,
  };
};

const setClaudeAgentFileAndKeys = async (input: {
  repoPath: string;
  brainDir: string;
  actorExid: string;
  hasRoles: boolean;
}): Promise<ClaudeAgentFileWrite> => {
  const name = asClaudeAgentName({ actorExid: input.actorExid });
  const path = join(input.brainDir, CLAUDE_AGENT_DIR, `${name}.md`);
  const settingsPath = join(input.brainDir, CLAUDE_SETTINGS_FILENAMES.repo);
  const from = dirname(input.brainDir);

  // the file on disk, if any, and whether rhachet rendered it
  const contentBefore = existsSync(path) ? readFileSync(path, 'utf8') : null;
  const isFileOfHuman =
    contentBefore !== null &&
    !contentBefore.includes(CLAUDE_AGENT_RENDERED_MARKER);

  // read the settings and plan a pure change; a malformed file refuses here, before any write
  const getSettingsBefore = async (): Promise<Record<string, unknown>> =>
    asSettingsRecord({
      value: await readClaudeCodeSettings({ from }),
      at: 'settings.of.repo.json',
    });
  const setSettingsAfter = async (inputSet: {
    before: Record<string, unknown>;
    after: Record<string, unknown>;
  }): Promise<void> => {
    // an unchanged file is never rewritten, so a replay of init leaves no diff
    if (!isDeepStrictEqual(inputSet.before, inputSet.after))
      await writeClaudeCodeSettings({ settings: inputSet.after, to: from });
  };

  // the file and the keys share one critical section, so a peer render never sees one without the other
  return withRepoMutex(
    { repoPath: input.repoPath, path: settingsPath },
    async () => {
      // a file of a human's is set aside, never a halt (`rule.forbid.content-checks-that-halt-enroll`):
      //   it stays as it is, and the keys that would point at it go
      if (isFileOfHuman && input.hasRoles) {
        const before = await getSettingsBefore();
        await setSettingsAfter({
          before,
          after: asSettingsWithoutClaudeAgent({ settings: before, name }),
        });
        return { path, kind: 'KEPT' as const, replaced: null };
      }

      // no roles, no boot: drop the keys, then the file of ours, so the default prompt stays
      if (!input.hasRoles) {
        const before = await getSettingsBefore();
        await setSettingsAfter({
          before,
          after: asSettingsWithoutClaudeAgent({ settings: before, name }),
        });
        if (contentBefore === null || isFileOfHuman)
          return { path, kind: 'ABSENT' as const, replaced: null };
        rmSync(path, { force: true });
        return { path, kind: 'DROPPED' as const, replaced: null };
      }

      // plan the keys first, so malformed settings refuse before any write; then the file, then the keys
      const before = await getSettingsBefore();
      const after = asSettingsWithClaudeAgent({ settings: before, name });
      // the body is the boot the generic render wrote, read back from the actor's own brain dir
      const content = asClaudeAgentFileContent({
        name,
        body: readFileSync(
          join(input.brainDir, BRAIN_DIR_BOOT_FILENAMES.bootMd),
          'utf8',
        ),
      });
      mkdirSync(dirname(path), { recursive: true });
      if (content !== contentBefore) setFileAtomic({ path: path, content });
      await setSettingsAfter({ before, after });

      // an `agent` value of a human's that the write replaced is named, never silent
      const agentBefore = before.agent;
      return {
        path,
        replaced:
          typeof agentBefore === 'string' &&
          agentBefore.trim() !== '' &&
          agentBefore !== name
            ? agentBefore
            : null,
        kind:
          contentBefore === null
            ? ('CREATED' as const)
            : content === contentBefore
              ? ('UNCHANGED' as const)
              : ('UPGRADED' as const),
      };
    },
  );
};
