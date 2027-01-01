import { ConstraintError } from 'helpful-errors';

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
import { BRAIN_DIR_AMBIENT_AGENT } from './constants';

type Settings = Record<string, unknown>;

const AMBIENT_AGENT_DESCRIPTION =
  "the main session's own boot (rendered by rhx init). never delegate to it. for an agent of your own, one session: claude --agent <yours>";

/**
 * .what = the file a brain dir has so a plain `claude` boots from the corpus: `agents/ambient.md`
 *         with the boot as its prompt, plus the settings that make it the default agent
 * .why = a plain `claude` at the repo root has no `--system-prompt-file`. an agent's prompt
 *        replaces the default system prompt, and the `agent` key makes it the default, so the
 *        repo's briefs reach the session with no enroll (define.invariant.brain-config-grove-vs-repo)
 *
 * .note = the file and the keys land together, in one op: a key with no file would start a plain
 *   session with no boot (proof 3: claude starts quiet), so the keys are written only beside a
 *   file this op just wrote, and removed with it
 * .note = no roles means no boot to deliver, so the file and the keys go; an empty body never
 *   replaces claude's default prompt
 * .note = the keys are `agent: ambient` and `permissions.deny: Agent(ambient)`. the agent file is
 *   also offered to every session as a subagent; the deny removes that offer and leaves the
 *   main session's own `agent` key intact (proof 8)
 * .note = a clone that spawns with `--system-prompt-file` boots from that flag, never from the key
 *   (proof 1): the two never both fire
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
  const setSettingsVia = async (
    asAfter: (before: Settings) => Settings,
  ): Promise<Settings> =>
    withRepoMutex(
      { repoPath: input.repoPath, path: settingsPath },
      async () => {
        const before = asSettingsRecord({
          value: await readClaudeCodeSettings({ from }),
          at: 'settings.of.repo.json',
        });
        const after = asAfter(before);
        if (!isDeepStrictEqual(before, after))
          await writeClaudeCodeSettings({ settings: after, to: from });
        return before;
      },
    );

  // no roles, no boot: drop the keys, then the file, so the default prompt stays
  if (!input.hasRoles) {
    await setSettingsVia((before) =>
      asSettingsWithoutAmbientKeys({ settings: before }),
    );
    const wasPresent = existsSync(agentPath);
    rmSync(agentPath, { force: true });
    return {
      agentPath,
      kind: wasPresent ? 'DROPPED' : 'ABSENT',
      agentReplaced: null,
    };
  }

  // the file first, then the keys: a key never lands before its file
  const content = asAmbientAgentFileContent({ body: input.body });
  const contentBefore = existsSync(agentPath)
    ? readFileSync(agentPath, 'utf8')
    : null;
  mkdirSync(dirname(agentPath), { recursive: true });
  if (content !== contentBefore) setFileAtomic({ path: agentPath, content });
  const settingsBefore = await setSettingsVia((before) =>
    asSettingsWithAmbientKeys({ settings: before }),
  );

  // an `agent` value of a human's is replaced while roles exist; the report names it
  const agentBefore = settingsBefore.agent;
  const agentReplaced =
    typeof agentBefore === 'string' &&
    agentBefore !== BRAIN_DIR_AMBIENT_AGENT.name
      ? agentBefore
      : null;

  return {
    agentPath,
    agentReplaced,
    kind:
      contentBefore === null
        ? 'CREATED'
        : content === contentBefore
          ? 'UNCHANGED'
          : 'UPGRADED',
  };
};

/**
 * .what = the agent file: a frontmatter, then the boot body as the prompt
 * .note = no `tools` line, so the agent inherits every tool a plain session has (proof 2). the
 *   description steers every session off delegation to it, and names the flag that brings back an
 *   agent of the human's own for one session (F2)
 */
export const asAmbientAgentFileContent = (input: { body: string }): string =>
  [
    '---',
    `name: ${BRAIN_DIR_AMBIENT_AGENT.name}`,
    // a colon and a space inside a plain yaml value is invalid, so the value is a json string (valid yaml)
    `description: ${JSON.stringify(AMBIENT_AGENT_DESCRIPTION)}`,
    '---',
    input.body,
  ].join('\n');

/**
 * .what = a settings value narrowed to a record, or a loud refusal
 * .why = a settings file is json a human may edit; a value of the wrong shape is refused, never
 *        dropped or overwritten, so the human's own entries are never lost
 */
const asSettingsRecord = (input: { value: unknown; at: string }): Settings => {
  if (
    typeof input.value !== 'object' ||
    input.value === null ||
    Array.isArray(input.value)
  )
    throw new ConstraintError('settings value is not an object', {
      at: input.at,
      hint: 'fix the value in the settings file, then run `rhx init` again',
    });
  return Object.fromEntries(Object.entries(input.value));
};

/**
 * .what = a `permissions.deny` value narrowed to a list of strings, or a loud refusal
 */
const asDenyList = (input: { value: unknown }): string[] => {
  if (
    !Array.isArray(input.value) ||
    !input.value.every((entry) => typeof entry === 'string')
  )
    throw new ConstraintError('permissions.deny is not a list of strings', {
      hint: 'fix the value in the settings file, then run `rhx init` again',
    });
  return [...input.value];
};

/**
 * .what = the settings with the `agent` key and the subagent deny set
 */
export const asSettingsWithAmbientKeys = (input: {
  settings: Settings;
}): Settings => {
  const permissions = asSettingsRecord({
    value: input.settings.permissions ?? {},
    at: 'permissions',
  });
  const deny = asDenyList({ value: permissions.deny ?? [] });
  return {
    ...input.settings,
    agent: BRAIN_DIR_AMBIENT_AGENT.name,
    permissions: {
      ...permissions,
      deny: deny.includes(BRAIN_DIR_AMBIENT_AGENT.denyEntry)
        ? deny
        : // sorted, as the role permission init sorts it: a replay of init then finds the list as it left it
          [...deny, BRAIN_DIR_AMBIENT_AGENT.denyEntry].sort(),
    },
  };
};

/**
 * .what = the settings without rhachet's `agent` key and deny entry; a key of a human's stays
 */
export const asSettingsWithoutAmbientKeys = (input: {
  settings: Settings;
}): Settings => {
  const { agent, permissions, ...rest } = input.settings;

  // the `agent` key goes only when it is ours
  const agentKept =
    agent === undefined || agent === BRAIN_DIR_AMBIENT_AGENT.name
      ? {}
      : { agent };

  // the deny entry goes; the rest of `permissions` stays, and an empty one is dropped
  if (permissions === undefined) return { ...rest, ...agentKept };
  const { deny, ...permissionsRest } = asSettingsRecord({
    value: permissions,
    at: 'permissions',
  });
  const denyKept = asDenyList({ value: deny ?? [] }).filter(
    (entry) => entry !== BRAIN_DIR_AMBIENT_AGENT.denyEntry,
  );
  const permissionsAfter = {
    ...permissionsRest,
    ...(denyKept.length > 0 ? { deny: denyKept } : {}),
  };
  return {
    ...rest,
    ...agentKept,
    ...(Object.keys(permissionsAfter).length > 0
      ? { permissions: permissionsAfter }
      : {}),
  };
};
