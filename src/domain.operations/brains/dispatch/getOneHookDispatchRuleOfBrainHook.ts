import { ConstraintError } from 'helpful-errors';

import type { BrainHook } from '@src/domain.objects/BrainHook';
import {
  HookDispatchRule,
  type HookDispatchRuleKind,
} from '@src/domain.objects/HookDispatchRule';
import { asCallOfInvoke } from '@src/domain.operations/invoke/asCallOfInvoke';
import { asRoleFileRunFrame } from '@src/domain.operations/invoke/asRoleFileRunFrame';
import { asRunTargetFromArgs } from '@src/domain.operations/invoke/asRunTargetFromArgs';
import { asWordsOfCommand } from '@src/domain.operations/invoke/asWordsOfCommand';
import { getOneTailAfterBin } from '@src/domain.operations/invoke/getOneTailAfterBin';
import { asShellAddressOfHook } from '@src/domain.operations/mech/address/asShellAddressOfHook';

import { closeSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { asClaudeEventOfBrainHookEvent } from './asClaudeEventOfBrainHookEvent';
import { asHookDispatchMatcherOfHook } from './asHookDispatchMatcherOfHook';
import { asTimeoutSecondsOfBrainHook } from './asTimeoutSecondsOfBrainHook';
import { getAllRoleExecutablesBySlug } from './getAllRoleExecutablesBySlug';
import { isHookMatcherPortable } from './isHookMatcherPortable';

/**
 * .what = the dispatcher rule for one declared role hook: its kind, the file it runs, its args
 * .why = the dispatcher runs each rule as rhx or bash ran it, minus the boot. that needs the file
 *   `rhx <skill>` would find, computed once here at sync, never per tool call
 *
 * .note = rhx hands a skill every arg after `run`: `rhx X --mode hook` runs `X.sh --skill X
 *   --mode hook`, and `rhachet run --repo R --role L --init I` runs `I.sh --repo R --role L
 *   --init I`. the rule keeps those args exactly
 * .note = a skill's call is read by the one reader that every trigg's call has, so a hook runs the same
 *   skill whose budget binds it (F244)
 * .note = a command this cannot read for certain runs as declared (`foreign`): the same process
 *   claude ran, so its verdict cannot drift
 */
export const getOneHookDispatchRuleOfBrainHook = (input: {
  hook: BrainHook;
  repoPath: string;
}): HookDispatchRule => {
  const { hook, repoPath } = input;

  // a matcher the dispatcher's bash would read otherwise than claude did is refused here, at sync
  const matcher = asHookDispatchMatcherOfHook({ hook });
  if (!isHookMatcherPortable({ matcher }))
    throw new ConstraintError(
      'a role hook matcher uses regex syntax that bash and claude would match differently',
      {
        author: hook.author,
        command: hook.command,
        matcher,
        hint: 'declare the matcher as an exact list (`Read|Write`) or a plain regex (`mcp__.*`): no \\d \\w \\s \\b, no (?…), no lazy quantifier',
      },
    );

  // the fields every kind shares, as the claude adapter would write them
  const { call } = asCallOfInvoke({ invoke: hook.command });
  const shared = {
    event: asClaudeEventOfBrainHookEvent({ event: hook.event }),
    matcher,
    timeoutSeconds: asTimeoutSecondsOfBrainHook({ timeout: hook.timeout }),
    author: hook.author,
    command: hook.command,
    when: hook.filter?.when ?? null,
    form: hook.form ?? 'onBrain',
    shell: call
      ? null
      : getOneShellAddressOfAuthor({
          author: hook.author,
          command: hook.command,
          repoPath,
        }),
  };
  const ofKind = (body: RuleBody): HookDispatchRule =>
    asRuleRefusedOnLineBreaker({
      rule: new HookDispatchRule({ ...shared, ...body }),
    });
  const asForeign = () =>
    ofKind({ kind: 'foreign', path: '', frame: '', args: [] });

  // a skill's call → the skill file rhx would find
  if (call)
    return getOneRuleOfRoleFile({
      repoPath,
      dir: 'skills',
      slug: call.skill,
      slugRepo: call.repo,
      slugRole: call.role,
      args: call.args,
      ofKind,
      asForeign,
    });

  // only a command that needs no shell can be split here exactly as the shell split it
  const { words } = asWordsOfCommand({ command: hook.command });
  if (!words) return asForeign();

  // `bash <path> [args]` → the file, run as bash ran it
  if (words[0] === 'bash' && words[1] && !words[1].startsWith('-'))
    return ofKind({
      kind: 'shell',
      path: words[1],
      frame: '',
      args: words.slice(2),
    });

  // `rhachet run --init X [--repo R] [--role L] [args]` → the init file rhx would find
  const [verb, ...args] = getOneTailAfterBin({ words, bin: 'rhachet' }) ?? [];
  const target = verb === 'run' ? asRunTargetFromArgs({ args }) : null;
  const isRefusedByRun = args.some((word) => word.startsWith('--attempts'));
  if (target?.init && !isRefusedByRun)
    return getOneRuleOfRoleFile({
      repoPath,
      dir: 'inits',
      slug: target.init,
      slugRepo: target.repo,
      slugRole: target.role,
      args,
      ofKind,
      asForeign,
    });

  // any other command runs as declared
  return asForeign();
};

/**
 * .what = the part of a rule that differs by its kind
 */
type RuleBody = Pick<HookDispatchRule, 'path' | 'frame' | 'args'> & {
  kind: HookDispatchRuleKind;
};

/**
 * .what = the address of a plain command, by the role its author names; null where the author is no
 *   role, so there is no dir to look in
 */
const getOneShellAddressOfAuthor = (input: {
  author: string;
  command: string;
  repoPath: string;
}): string | null => {
  const [, repo, role] =
    /^repo=([^/\s]+)\/role=([^/\s]+)$/.exec(input.author) ?? [];
  if (!repo || !role) return null;
  return asShellAddressOfHook({
    repo,
    role,
    command: input.command,
    repoPath: input.repoPath,
  });
};

/**
 * .what = the rule as given, or a refusal where any of its fields has a line's end or a field
 *   separator in it
 * .why = every field lands on one line of the manifest; such a character would split that line, and
 *   the dispatcher would read a rule no role declared. refused here, at sync, for every field
 */
const asRuleRefusedOnLineBreaker = (input: {
  rule: HookDispatchRule;
}): HookDispatchRule => {
  const { rule } = input;
  const fields: Record<string, string> = {
    matcher: rule.matcher,
    author: rule.author,
    command: rule.command,
    path: rule.path,
    frame: rule.frame,
    when: rule.when ?? '',
    ...Object.fromEntries(
      Array.from(rule.args, (arg, at) => [`args[${at}]`, arg]),
    ),
  };
  const fieldsBroken = Object.entries(fields).flatMap(([name, value]) =>
    ['\n', '\r', '\x1e', '\x1f'].some((char) => value.includes(char))
      ? [name]
      : [],
  );
  if (fieldsBroken.length)
    throw new ConstraintError('a role hook holds a line break', {
      author: rule.author,
      command: rule.command,
      fieldsBroken,
      hint: 'declare the hook on one line, in the role that authors it',
    });
  return rule;
};

/**
 * .what = the rule for a role file rhx would run, or `foreign` when rhx would find none or many
 */
const getOneRuleOfRoleFile = (input: {
  repoPath: string;
  dir: 'skills' | 'inits';
  slug: string;
  slugRepo: string | null;
  slugRole: string | null;
  args: string[];
  ofKind: (body: RuleBody) => HookDispatchRule;
  asForeign: () => HookDispatchRule;
}): HookDispatchRule => {
  // exactly one file, or rhx itself would refuse; that refusal stays rhx's own
  const found = getAllRoleExecutablesBySlug({
    repoPath: input.repoPath,
    dir: input.dir,
    slug: input.slug,
    slugRepo: input.slugRepo,
    slugRole: input.slugRole,
  });
  if (found.length !== 1) return input.asForeign();
  const file = found[0]!;

  // the frame rhx printed before the file ran
  const frame = asRoleFileRunFrame({
    dir: input.dir,
    slugRepo: file.slugRepo,
    slugRole: file.slugRole,
    slug: input.slug,
  });

  // rhx ran the file by its own shebang; a bash file may be sourced, any other runs as itself
  const isBash = isBashShebangOrNoneOfLine({
    line: getOneLineFirstOfFile({ path: join(input.repoPath, file.path) }),
  });
  return input.ofKind({
    kind: isBash ? (input.dir === 'skills' ? 'rhx-skill' : 'rhx-init') : 'exec',
    path: file.path,
    frame,
    args: input.args,
  });
};

/**
 * .what = the first line of a file, read from its first 128 bytes (a shebang fits within)
 * .why = the read is the i/o; the shebang verdict stays a pure check on the line
 */
const getOneLineFirstOfFile = (input: { path: string }): string => {
  const fd = openSync(input.path, 'r');
  try {
    const buffer = Buffer.alloc(128);
    const bytes = readSync(fd, buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytes).toString('utf-8').split('\n')[0]!;
  } finally {
    closeSync(fd);
  }
};

/**
 * .what = whether a file's first line runs it under bash: a bash shebang, or none (bash runs a
 *   file with none)
 */
const isBashShebangOrNoneOfLine = (input: { line: string }): boolean => {
  if (!input.line.startsWith('#!')) return true;
  return /\bbash\b/.test(input.line);
};
