import {
  CLAUDE_SETTINGS_FILENAMES,
  readClaudeCodeSettings,
  writeClaudeCodeSettings,
} from '@src/domain.operations/brains/claudeCodeSettings';
import { withRepoMutex } from '@src/infra/lock/withRepoMutex';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { asAmbientAgentFileContent } from './asAmbientAgentFileContent';
import { asAmbientAgentKind } from './asAmbientAgentKind';
import { asReplacedAgentValue } from './asReplacedAgentValue';
import { asSettingsRecord } from './asSettingsRecord';
import { asSettingsWithAmbientKeys } from './asSettingsWithAmbientKeys';
import { asSettingsWithoutAmbientKeys } from './asSettingsWithoutAmbientKeys';
import { BRAIN_DIR_AMBIENT_AGENT } from './constants';

/**
 * .what = the file a brain dir has so a plain `claude` boots from the corpus: `agents/ambient.md`
 *         with the boot as its prompt, plus the settings that make it the default agent
 * .why = a plain `claude` at the repo root has no `--system-prompt-file`. an agent's prompt
 *        replaces the default system prompt, and the `agent` key makes it the default, so the
 *        repo's briefs reach the session with no enroll (define.invariant.brain-config-grove-vs-repo)
 *
 * .note = the file and the keys land together, in one op, under one mutex: a key with no file would
 *   start a plain session with no boot, and a concurrent render must never split the two. the keys
 *   are written only beside a file this op just wrote, and removed with it
 * .note = no roles means no boot to deliver, so the file and the keys go; an empty body never
 *   replaces claude's default prompt
 * .note = the keys are `agent: ambient` and `permissions.deny: Agent(ambient)`. the agent file is
 *   also offered to every session as a subagent; the deny removes that offer and leaves the
 *   main session's own `agent` key intact
 * .note = a clone that spawns with `--system-prompt-file` boots from that flag, never from the key:
 *   the two never both fire
 * .note = a `permissions.deny` entry of a human's stays; an `agent` value of a human's is
 *   replaced while roles exist (the repo's boot is the main session's prompt) and kept when
 *   the roles go
 */
export const setBrainDirAmbientAgent = async (input: {
  repoPath: string;
  brainDir: string;
  body: string;
  hasRoles: boolean;
}): Promise<{
  agentPath: string;
  kind: 'CREATED' | 'UPGRADED' | 'UNCHANGED' | 'DROPPED' | 'ABSENT';
  /** the `agent` value of a human's that this write replaced, else null */
  agentReplaced: string | null;
}> => {
  const agentPath = join(
    input.brainDir,
    BRAIN_DIR_AMBIENT_AGENT.dir,
    BRAIN_DIR_AMBIENT_AGENT.file,
  );
  const settingsPath = join(input.brainDir, CLAUDE_SETTINGS_FILENAMES.repo);
  const from = dirname(input.brainDir);

  /**
   * .what = read the settings and plan a pure change; a malformed file refuses here, before any write
   * .why = the plan runs before the agent file is written, so a refusal leaves no orphan file
   * .note = runs inside the one mutex of the op, and never takes its own
   */
  const getSettingsPlanVia = async (inputVia: {
    asAfter: (before: Record<string, unknown>) => Record<string, unknown>;
  }) => {
    const before = asSettingsRecord({
      value: await readClaudeCodeSettings({ from }),
      at: 'settings.of.repo.json',
    });
    return { before, after: inputVia.asAfter(before) };
  };

  /**
   * .what = write a planned settings change, only if it differs
   * .why = an unchanged file is never rewritten, so a replay of init leaves no diff
   */
  const setSettingsPlan = async (inputPlan: {
    before: Record<string, unknown>;
    after: Record<string, unknown>;
  }): Promise<void> => {
    if (!isDeepStrictEqual(inputPlan.before, inputPlan.after))
      await writeClaudeCodeSettings({ settings: inputPlan.after, to: from });
  };

  // the file and the keys share one critical section, so a peer render never sees one without the other
  return withRepoMutex(
    { repoPath: input.repoPath, path: settingsPath },
    async () => {
      // no roles, no boot: drop the keys, then the file, so the default prompt stays
      if (!input.hasRoles) {
        await setSettingsPlan(
          await getSettingsPlanVia({
            asAfter: (before) =>
              asSettingsWithoutAmbientKeys({ settings: before }),
          }),
        );
        const wasPresent = existsSync(agentPath);
        rmSync(agentPath, { force: true });
        return {
          agentPath,
          kind: wasPresent ? ('DROPPED' as const) : ('ABSENT' as const),
          agentReplaced: null,
        };
      }

      // plan the keys first, so malformed settings refuse before any write; then the file, then the keys
      const settingsPlan = await getSettingsPlanVia({
        asAfter: (before) => asSettingsWithAmbientKeys({ settings: before }),
      });
      const content = asAmbientAgentFileContent({ body: input.body });
      const contentBefore = existsSync(agentPath)
        ? readFileSync(agentPath, 'utf8')
        : null;
      mkdirSync(dirname(agentPath), { recursive: true });
      if (content !== contentBefore)
        setFileAtomic({ path: agentPath, content });
      await setSettingsPlan(settingsPlan);

      return {
        agentPath,
        agentReplaced: asReplacedAgentValue({
          value: settingsPlan.before.agent,
        }),
        kind: asAmbientAgentKind({ contentBefore, content }),
      };
    },
  );
};
