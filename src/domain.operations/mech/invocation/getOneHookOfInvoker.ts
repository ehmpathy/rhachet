import { HelpfulError } from 'helpful-errors';
import { toMilliseconds } from 'iso-time';

import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { asBrainHookEventOfClaudeEvent } from '@src/domain.operations/brains/dispatch/asBrainHookEventOfClaudeEvent';
import { asHookDispatchRulesFromManifestText } from '@src/domain.operations/brains/dispatch/asHookDispatchRulesFromManifestText';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getHostUptimeMsOrNull } from '@src/infra/host/getHostUptimeMsOrNull';
import { getOneProcStartTicks } from '@src/infra/proc/getOneProcStartTicks';
import { MECH_ENV_KEYS } from '@src/utils/mechEnvKeys';

import { join } from 'node:path';
import type { MechGateTrigg } from './gate/asMechGateArgs';

/**
 * .what = the hook that this `rhx` is inside, as its gate has to know it; null where it is in none, or where
 *   that hook's own time is over
 * .why = a hook that is a plain command has no word of ours on its line. so the dispatcher names it in the env,
 *   and the `rhx` in there has the hook's budget, its strikes, and its quarantine (F246)
 *
 * .note = its text has two parts: when the hook began, by `/proc/uptime`, and its private dir, on one line; then
 *   that hook's own lines of the manifest, byte for byte. so whose it is rests on no file that may be gone (F267)
 * .note = the clock of `/proc/uptime` counts time asleep. while the hook's shell is alive no clock is asked, since
 *   the box may have slept (F271)
 */
export const getOneHookOfInvoker = (
  input: { env: NodeJS.ProcessEnv } = { env: process.env },
):
  | { hook: Extract<MechGateTrigg, { kind: 'hook' }>; lack: null }
  | { hook: null; lack: string | null } => {
  const text = input.env[MECH_ENV_KEYS.hook];
  if (!text) return { hook: null, lack: null };

  // whose it is, by that hook's own lines
  const [head = '', ...lines] = text.split('\n');
  const [, began, dir] = /^(\d+(?:\.\d+)?) (\/.*)$/.exec(head) ?? [];
  const rule = asRuleOrNull({ text: lines.join('\n') });
  const [, repo, role] =
    /^repo=([^/\s]+)\/role=([^/\s]+)$/.exec(rule?.author ?? '') ?? [];
  if (!began || !dir || !rule || !repo || !role)
    return { hook: null, lack: `${MECH_ENV_KEYS.hook} can't be read` };

  // a daemon that a shell line left behind is not that hook for ever
  if (!isShellAlive({ dir }) && isPastTime({ began: Number(began), rule }))
    return { hook: null, lack: null };

  return {
    hook: {
      kind: 'hook',
      address: `hook://brain.${rule.brainEvent}`,
      invoke: rule.command,
      role: { repo, role },
      hook: rule.brainEvent === 'onTool' ? 'guard' : 'plain',

      // that hook's own gate, or its watchdog, has the clock
      timeout: null,
      within: null,
      dir: { under: dir },
    },
    lack: null,
  };
};

/**
 * .what = the one rule of these lines, with its event as rhachet names it; null where they can't be read
 */
const asRuleOrNull = (input: { text: string }) => {
  try {
    const [rule, ...others] = asHookDispatchRulesFromManifestText({
      text: input.text,
      path: `$${MECH_ENV_KEYS.hook}`,
    });
    if (!rule || others.length > 0) return null;
    return {
      author: rule.author,
      command: rule.command,
      timeoutSeconds: rule.timeoutSeconds,
      brainEvent: asBrainHookEventOfClaudeEvent({ event: rule.event }),
    };
  } catch (error) {
    // each of the two throws one of helpful-errors' own for a text that no init wrote
    if (error instanceof HelpfulError) return null;
    throw error;
  }
};

/** a pid may be another process's by then, and the moment it began tells */
const isShellAlive = (input: { dir: string }): boolean => {
  const text = getFileContentOrNull({ path: join(input.dir, 'shell') });
  const [, pid, ticks] = /^(\d+) (\d+)\s*$/.exec(text ?? '') ?? [];
  if (!pid || !ticks) return false;
  return getOneProcStartTicks({ pid: Number(pid) }) === Number(ticks);
};

/** later than its own timeout after it began, `hookFloor` at least; a box with no such clock says yes */
const isPastTime = (input: {
  began: number;
  rule: Pick<HookDispatchRule, 'timeoutSeconds'>;
}): boolean => {
  const uptimeMs = getHostUptimeMsOrNull();
  if (uptimeMs === null) return true;
  const ageMs = uptimeMs - input.began * 1000;
  const spanMs = Math.max(
    input.rule.timeoutSeconds * 1000,
    toMilliseconds(MECH_BUILTIN_LIMITS.hooks.hookFloor),
  );
  return ageMs < 0 || ageMs > spanMs;
};
