import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';
import { asCloneAddressWhole } from '@src/domain.operations/clone/asCloneAddressWhole';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { getOneGitRepoRootSync } from '@src/infra/git/getOneGitRepoRootSync';
import { asQuantCount } from '@src/infra/quant/asQuantCount';
import { MECH_ENV_KEYS } from '@src/utils/mechEnvKeys';

import { asMechInvocationOutcomeOfWords } from './asMechInvocationOutcomeOfWords';
import { execMechProgram, type MechStdin } from './execMechProgram';
import { asMechGateArgs, type MechGateTrigg } from './gate/asMechGateArgs';
import { asMechGatePieces } from './gate/asMechGatePieces';
import { getOneMechGatePath } from './gate/getOneMechGatePath';

/**
 * .what = how an invocation went, and all that is to be told of it
 */
export interface MechInvocationRan {
  /** its own name, as its record has it; null where it never began, or no mech has a part in it */
  slug: string | null;

  /** null where no mech has a part in it: a box that isn't linux, or a dir with no repo around it */
  outcome: MechInvocationOutcome | null;

  /** for whoever passes one on: the skill's own, or that of its outcome */
  exit: number;

  /** rhachet's own lines, for a person */
  said: string;

  /** the skill's own; null where it went straight to the invoker's */
  stdout: string | null;

  /** the skill's own: the last of it */
  stderr: string;
}

/**
 * .what = one invocation of a skill, from its first look at a budget to the word that it is over
 * .why = a call, a tick, and an event each start a skill, and each has to read one shape back, with a gate
 *   or with none
 *
 * .note = the gate is the watcher, and all it says comes by its stderr. so this waits, and watches naught
 * .note = what is rare is loaded as it is needed: each `rhx` pays for whatever is loaded here
 */
export const execMechInvocation = (
  input: {
    skill: RoleSkillFound;
    args: string[];
    trigg: MechGateTrigg;

    /** the serial of the clone it is of */
    clone: string | null;
    stdin: MechStdin;
    stdout: 'inherit' | 'read';
  },
  options: {
    platform: string;
    gate: ReturnType<typeof getOneMechGatePath>;
  } = { platform: process.platform, gate: getOneMechGatePath() },
): MechInvocationRan => {
  const { clone, stdin, stdout } = input;
  const command = asCommandOf(input);
  const gitroot = getOneGitRepoRootSync({ from: process.cwd() });

  // what it runs is no part of the hook that this `rhx` is in
  const { [MECH_ENV_KEYS.hook]: hookText, ...envOfCaller } = process.env;

  // a sock's skill is told whose event it has: the tree's, or one clone's
  const env =
    input.trigg.kind === 'sock'
      ? {
          ...envOfCaller,
          [MECH_ENV_KEYS.sockFor]: clone
            ? asCloneAddressWhole({ serial: clone })
            : 'tree',
        }
      : envOfCaller;

  // off linux, and outside of any repo, it is the plain start that it always was
  if (options.platform !== 'linux' || gitroot === null) {
    const ran = execMechProgram({ command, env, stdin, stdout, said: null });
    return {
      slug: null,
      outcome: null,
      exit: ran.exit ?? 1,
      said: '',
      stdout: ran.stdout,
      stderr: ran.stderr.toString('utf8'),
    };
  }

  // a call from inside a hook that is a plain command is that hook's
  const inside = hookText ? loadHookOfInvoker().getOneHookOfInvoker() : null;
  const trigg = (input.trigg.kind === 'call' && inside?.hook) || input.trigg;
  const lackOfHook = inside?.lack
    ? `👉 rhx ${input.skill.slug} ran as a call of its own: ${inside.lack}, so whose hook it is in isn't known\n`
    : '';

  // by the gate, where it can
  const { repo, role, slug } = input.skill;
  const skill = asSkillAddress({ repo, role, skill: slug });
  const { path, lack } = options.gate;
  const ran = path
    ? execMechProgram({
        command: [
          path,
          ...asMechGateArgs({
            tree: gitroot,
            skill,
            trigg,
            clone,
            words: 'stderr',
            how: { kind: 'start', command },
          }),
        ],
        env,
        stdin,
        stdout,
        said: { most: SAID_MOST },
      })
    : null;
  const pieces = ran && asMechGatePieces(ran);
  const read = asMechInvocationOutcomeOfWords({
    verdicts: pieces?.verdicts ?? [],
    exit: ran?.exit ?? null,
  });

  // naught of it began, so it runs as on a box with no gate
  if (!('outcome' in read)) {
    const unwatched = loadUnwatched().execMechInvocationUnwatched(
      { ...input, trigg, skill, command, env, cause: lack ?? read.unable },
      { gitroot },
    );
    return { ...unwatched, said: `${lackOfHook}${unwatched.said}` };
  }
  const { outcome } = read;

  // whoever comes next would end what it left; its invoker is the soonest
  if (outcome.how === 'lost') {
    const tree = loadTreeDir().genMechTreeDir({ gitroot });
    if (tree) loadReaper().setMechInvocationsLostReaped({}, { tree }, options);
  }
  const isToldByGate = outcome.how === 'ended' || pieces?.say;
  const told = isToldByGate
    ? (pieces?.say ?? '')
    : (loadToldText().asMechInvocationToldText(
        {
          skill,
          trigg: trigg.kind === 'call' ? 'call' : trigg.address,
          clone,
          outcome,
          now: loadTime().now(),
        },
        {
          tree: gitroot,
          runtime: loadTreeDir().genMechTreeDir({ gitroot })?.dir ?? null,
        },
      ) ?? '');
  return {
    slug: pieces?.slug ?? null,
    outcome,
    exit: outcome.how === 'lost' ? 1 : (ran?.exit ?? 1),
    said: `${lackOfHook}${told}`,
    stdout: ran?.stdout ?? null,
    stderr: `${pieces?.err ?? ''}${pieces?.rest ?? ''}`,
  };
};

/** half for the last of the skill's stderr, half for the rest that the gate says, and the head of each piece */
const SAID_MOST =
  2 * asQuantCount({ quant: MECH_BUILTIN_LIMITS.gate.stderrKept }) + 65_536;

/** bash reads the whole as one line, so each word that has aught in it but these letters is in quotes */
const asCommandOf = (input: {
  skill: RoleSkillFound;
  args: string[];
}): [string, ...string[]] => {
  const line = Array.from([input.skill.path, ...input.args], (word) =>
    /^[a-zA-Z0-9_\-./:@=]+$/.test(word)
      ? word
      : `'${word.replace(/'/g, "'\\''")}'`,
  ).join(' ');
  return ['/bin/bash', '-c', line];
};

/**
 * .what = the rare parts, each loaded on the first need of it
 *
 * .note = a synchronous `require` has no type of its own, so each cast names the very module it loads
 */
const loadHookOfInvoker = () =>
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('./getOneHookOfInvoker') as typeof import('./getOneHookOfInvoker');
const loadUnwatched = () =>
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('./execMechInvocationUnwatched') as typeof import('./execMechInvocationUnwatched');
const loadToldText = () =>
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('./asMechInvocationToldText') as typeof import('./asMechInvocationToldText');
const loadTime = () =>
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('iso-time') as typeof import('iso-time');
const loadTreeDir = () =>
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('@src/domain.operations/mech/tree/genMechTreeDir') as typeof import('@src/domain.operations/mech/tree/genMechTreeDir');
const loadReaper = () =>
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('./setMechInvocationsLostReaped') as typeof import('./setMechInvocationsLostReaped');
