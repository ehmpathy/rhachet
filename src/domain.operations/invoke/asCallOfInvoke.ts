import { HOOK_DISPATCH_RHX_SHORT_CIRCUITS } from '@src/domain.operations/brains/dispatch/constants';

import { asRunTargetFromArgs } from './asRunTargetFromArgs';
import { asWordsOfCommand } from './asWordsOfCommand';
import { getOneTailAfterBin } from './getOneTailAfterBin';

/**
 * .what = the one skill a call runs, and the args it hands it
 *
 * .note = `args` is each word after `run`, the skill's own flag among them, since that is what `rhx`
 *   hands a skill's file
 */
export interface SkillCall {
  skill: string;
  repo: string | null;
  role: string | null;
  args: string[];
}

/**
 * .what = a trigg's `invoke` → the skill it calls, or why it is no one call of a skill
 * .why = whose budget binds is known by the skill, so each reader of a call has to read it as `rhx`
 *   itself does: the parser, the hooks, the wakes, and a package's build
 *
 * .note = whether that skill exists is asked by who has the skills at hand
 */
export const asCallOfInvoke = (input: {
  invoke: string;
}): { call: SkillCall; lack: null } | { call: null; lack: string } => {
  const asLack = (lack: string) => ({ call: null, lack }) as const;

  // the words, as a terminal reads them
  const read = asWordsOfCommand({ command: input.invoke });
  if (read.lack !== null) return asLack(read.lack);

  // what `rhachet run` is handed, by either name of it
  const args = asRunArgsOfWords({ words: read.words });
  if (args.lack !== null) return asLack(args.lack);

  // what `run` itself would refuse
  const lackOfFlags = getOneLackOfRunFlags({ args: args.run });
  if (lackOfFlags) return asLack(lackOfFlags);

  // the target, by the reader `rhx` has
  const target = asRunTargetFromArgs({ args: args.run });
  if (target.init) return asLack('it runs an init, and an init is no skill');
  if (!target.skill) return asLack('it names no skill');
  return {
    call: {
      skill: target.skill,
      repo: target.repo,
      role: target.role,
      args: args.run,
    },
    lack: null,
  };
};

/**
 * .what = the words of a call → the args that `rhachet run` gets
 */
const asRunArgsOfWords = (input: {
  words: string[];
}): { run: string[]; lack: null } | { run: null; lack: string } => {
  const asLack = (lack: string) => ({ run: null, lack }) as const;

  // `rhx <skill> …` is `rhachet run --skill <skill> …`
  const tailOfRhx = getOneTailAfterBin({ words: input.words, bin: 'rhx' });
  if (tailOfRhx) {
    const [skill] = tailOfRhx;
    if (!skill) return asLack('it names no skill');
    if (skill.startsWith('-'))
      return asLack(`it has \`${skill}\` where the skill's name goes`);
    if (HOOK_DISPATCH_RHX_SHORT_CIRCUITS.includes(skill))
      return asLack(`\`rhx ${skill}\` is a command of rhachet's own, no skill`);
    return { run: ['--skill', ...tailOfRhx], lack: null };
  }

  // `rhachet run …`
  const tailOfRhachet = getOneTailAfterBin({
    words: input.words,
    bin: 'rhachet',
  });
  if (tailOfRhachet?.[0] === 'run')
    return { run: tailOfRhachet.slice(1), lack: null };
  return asLack('it is no `rhx` call');
};

/** the flags `run` reads for itself, till the first word that is the skill's own */
export const RUN_FLAGS_WITH_VALUE = [
  '--skill',
  '-s',
  '--init',
  '-i',
  '--repo',
  '--role',
  '-r',
  '--attempts',
];
export const RUN_FLAGS_ALONE = ['--help', '-h'];

/**
 * .what = why `run` would refuse its flags, or null where it would not
 * .why = a call that `rhx` refuses each time would be a trigg that never runs
 */
const getOneLackOfRunFlags = (input: { args: string[] }): string | null => {
  const [word, ...rest] = input.args;
  if (word === undefined) return null;
  if (RUN_FLAGS_ALONE.includes(word))
    return getOneLackOfRunFlags({ args: rest });

  // the first word that is none of run's own ends its read
  const [flag = ''] = word.startsWith('--') ? word.split('=') : [word];
  if (!RUN_FLAGS_WITH_VALUE.includes(flag)) return null;
  if (flag === '--attempts')
    return 'it has `--attempts`, which `rhx` refuses for a skill';
  if (word !== flag) return getOneLackOfRunFlags({ args: rest });
  if (rest.length === 0) return `its \`${flag}\` has no value`;
  return getOneLackOfRunFlags({ args: rest.slice(1) });
};
