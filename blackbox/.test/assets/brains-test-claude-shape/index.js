/**
 * test brain adapter that writes hooks in claude's real shape, as `rhachet-brains-anthropic` does:
 * each entry is `{ matcher, hooks: [{ type, command, timeout, author }] }`, with the author on the hook
 *
 * .why = the `rhachet-brains-test` adapter of the boot-guard fixture writes flat entries
 *   (`{ matcher, command, timeout }`), which a check that reads `entry.hooks` and `hook.author`
 *   never sees. a scene that needs such a check to meet a hook uses this adapter
 */

const fs = require('fs');
const path = require('path');

const getConfigPath = (repoPath) => path.join(repoPath, '.claude', 'settings.json');

const readConfig = (repoPath) => {
  const configPath = getConfigPath(repoPath);
  if (!fs.existsSync(configPath)) return { hooks: {} };
  return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
};

const writeConfig = (repoPath, config) => {
  const configPath = getConfigPath(repoPath);
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf-8');
};

const CLAUDE_EVENT_OF = { onBoot: 'SessionStart', onTool: 'PreToolUse', onTalk: 'UserPromptSubmit', onStop: 'Stop' };
const toClaudeEvent = (e) => CLAUDE_EVENT_OF[e] || e;
const toRhachetEvent = (e) => Object.entries(CLAUDE_EVENT_OF).find(([, v]) => v === e)?.[0] || e;

const asBrainHooks = (claudeEvent, entries) =>
  (entries ?? []).flatMap((entry) =>
    Array.from(entry.hooks ?? [], (hook) => ({
      author: hook.author ?? 'unknown',
      event: toRhachetEvent(claudeEvent),
      command: hook.command,
      timeout: hook.timeout ? { seconds: hook.timeout } : { seconds: 30 },
      ...(entry.matcher !== '*' && { filter: { what: entry.matcher } }),
    })),
  );

const getBrainHooks = ({ brain, repoPath }) => {
  if (brain !== 'claude-code' && brain !== 'anthropic/claude/code') return null;

  const all = async (query) => {
    const config = readConfig(repoPath);
    const authorFilter = query?.by?.filter?.author ?? query?.by?.author;
    return Object.entries(config.hooks || {})
      .flatMap(([claudeEvent, entries]) => asBrainHooks(claudeEvent, entries))
      .filter((hook) => !authorFilter || hook.author === authorFilter);
  };

  const upsert = async ({ hook }) => {
    const config = readConfig(repoPath);
    const claudeEvent = toClaudeEvent(hook.event);
    const matcher = hook.filter?.what ?? '*';
    const seconds = Math.round(hook.timeout?.seconds ?? 30);
    const claudeHook = { type: 'command', command: hook.command, timeout: seconds, author: hook.author };
    if (!config.hooks) config.hooks = {};
    const entries = config.hooks[claudeEvent] ?? [];
    for (const entry of entries) {
      if (entry.matcher === matcher) continue;
      entry.hooks = entry.hooks.filter((h) => !(h.author === hook.author && h.command === hook.command));
    }
    const target = entries.find((entry) => entry.matcher === matcher);
    if (!target) entries.push({ matcher, hooks: [claudeHook] });
    else {
      const idx = target.hooks.findIndex((h) => h.author === hook.author && h.command === hook.command);
      if (idx >= 0) target.hooks[idx] = claudeHook;
      else target.hooks.push(claudeHook);
    }
    config.hooks[claudeEvent] = entries.filter((entry) => entry.hooks.length > 0);
    writeConfig(repoPath, config);
    return hook;
  };

  return {
    slug: 'claude-code',
    dao: {
      get: {
        one: async ({ by }) => {
          const { author, event, command } = by.unique;
          const found = (await all()).find((h) => h.author === author && h.event === event && h.command === command);
          return found ?? null;
        },
        all,
      },
      set: { findsert: upsert, upsert },
      del: async ({ by }) => {
        const { author, event, command } = by.unique;
        const config = readConfig(repoPath);
        const claudeEvent = toClaudeEvent(event);
        if (!config.hooks?.[claudeEvent]) return;
        for (const entry of config.hooks[claudeEvent])
          entry.hooks = entry.hooks.filter((h) => !(h.author === author && h.command === command));
        config.hooks[claudeEvent] = config.hooks[claudeEvent].filter((entry) => entry.hooks.length > 0);
        if (config.hooks[claudeEvent].length === 0) delete config.hooks[claudeEvent];
        writeConfig(repoPath, config);
      },
    },
  };
};

module.exports = { getBrainHooks };
