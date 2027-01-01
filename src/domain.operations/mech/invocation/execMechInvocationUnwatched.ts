import { now as getNow } from 'iso-time';

import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import { asMechDir } from '@src/domain.operations/mech/address/asMechDir';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { getAllBinPathsOf } from '@src/infra/bin/getAllBinPathsOf';
import { isErrnoEnoent } from '@src/infra/filesystem/isErrnoEnoent';
import { withDiskRefusalAsNull } from '@src/infra/filesystem/withDiskRefusalAsNull';
import { MECH_ENV_KEYS } from '@src/utils/mechEnvKeys';

import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { MechUnwatchedCause } from './asMechUnwatchedText';
import { asPathWithoutMechRefuse } from './asPathWithoutMechRefuse';
import { execMechProgram, type MechStdin } from './execMechProgram';
import type { MechGateTrigg } from './gate/asMechGateArgs';
import { setMechInvocationTurnedAway } from './setMechInvocationTurnedAway';
import { setMechInvocationUnwatchedOver } from './setMechInvocationUnwatchedOver';

/**
 * .what = one invocation on a box where no gate can take it: refused where it is quarantined, else run with
 *   no limit, as ever; and put on record
 * .why = a box that can set no limits still runs each skill, and a marker binds with no kernel's help
 *   (`[i006]`, `[i009]`)
 */
export const execMechInvocationUnwatched = (
  input: {
    skill: string;
    trigg: MechGateTrigg;
    clone: string | null;
    cause: MechUnwatchedCause;
    command: [string, ...string[]];
    env: NodeJS.ProcessEnv;
    stdin: MechStdin;
    stdout: 'inherit' | 'read';
  },
  context: { gitroot: string },
): {
  slug: string | null;
  outcome: MechInvocationOutcome;
  exit: number;
  said: string;
  stdout: string | null;
  stderr: string;
} => {
  const { skill, trigg, clone, cause } = input;
  const places = genMechTreePlaces(context);
  const { tree } = places.tree;

  // a marker refuses here too
  const turned = setMechInvocationTurnedAway(
    { skill, trigg, clone, now: getNow() },
    places,
  );
  if (turned) {
    noteStoppedInHook({ trigg, word: 'refused quarantined' });
    if (turned.check === 'due') askForLedger({ tree });
    const { outcome, said } = turned;
    return { slug: null, outcome, exit: 2, said, stdout: null, stderr: '' };
  }

  // run it, as ever
  const began = process.hrtime.bigint();
  const ran = execMechProgram({
    command: input.command,
    env: genEnvOfSkill({ skill, tree, env: input.env }),
    stdin: input.stdin,
    stdout: input.stdout,
    said: null,
  });
  const wallMs = Number(process.hrtime.bigint() - began) / 1_000_000;
  const exit = ran.exit ?? 1;

  // and say so
  const outcome = {
    watch: 'unwatched',
    how: 'ended',
    exit,
    loss: null,
  } as const;
  const { slug, said, check } = setMechInvocationUnwatchedOver(
    {
      skill,
      trigg,
      clone,
      cause,
      outcome,
      wall: `PT${Math.round(wallMs) / 1000}S` as const,
      now: getNow(),
    },
    places,
  );
  if (check === 'due') askForLedger({ tree });
  return {
    slug,
    outcome,
    exit,
    said,
    stdout: ran.stdout,
    stderr: ran.stderr.toString('utf8'),
  };
};

/**
 * .what = as a gate has it: its own dir, made, and our stand-ins ahead on the `PATH`
 *
 * .note = inside a disk fence it keeps its invoker's dir, the one place where it may write (F375)
 */
const genEnvOfSkill = (input: {
  skill: string;
  tree: string;
  env: NodeJS.ProcessEnv;
}): NodeJS.ProcessEnv => {
  const { env } = input;
  const mech = env[MECH_ENV_KEYS.gate]
    ? null
    : asMechOfAddress({ address: input.skill });
  const dir = mech && join(input.tree, asMechDir({ mech }));
  if (dir) withDiskRefusalAsNull(() => mkdirSync(dir, { recursive: true }));
  const refuse = getAllBinPathsOf({ name: 'mech.refuse' }).find(existsSync);
  return {
    ...env,
    ...(dir ? { [MECH_ENV_KEYS.dir]: dir } : {}),
    ...(refuse && env.PATH
      ? { PATH: `${refuse}:${asPathWithoutMechRefuse({ path: env.PATH })}` }
      : {}),
  };
};

/**
 * .what = the word of an invocation that was stopped inside a hook, left where that hook's dispatcher reads it
 * .why = the hook's shell line may hide the exit, and a guard whose `rhx` was refused has to deny (F246). a
 *   gate writes the same: `note_stopped`, in `hook.rs`
 *
 * .note = with no such dir the hook is over, and no one is left to read it
 */
const noteStoppedInHook = (input: {
  trigg: MechGateTrigg;
  word: string;
}): void => {
  const { trigg, word } = input;
  if (trigg.kind !== 'hook' || !trigg.dir || !('under' in trigg.dir)) return;
  const path = join(trigg.dir.under, 'stopped');
  try {
    withDiskRefusalAsNull(() => appendFileSync(path, `${word}\n`));
  } catch (error) {
    if (!isErrnoEnoent(error)) throw error;
  }
};

/**
 * .what = the ledger grew by one more part, or began a day: a gate asks its settler the same
 * .why = a day's file to close may take it seconds, and its skill is over by then. so no one waits on it, and
 *   it goes on past our own end
 *
 * .note = one that can't start, or ends before it read its job, is passed over: the next one due asks again
 */
const askForLedger = (input: { tree: string }): void => {
  const program = getAllBinPathsOf({ name: 'run.bun.rhachet-roles.bc' }).find(
    existsSync,
  );
  if (!program) return;
  const settler = spawn(program, ['mech', 'settle'], {
    cwd: input.tree,
    env: process.env,
    stdio: ['pipe', 'ignore', 'ignore'],
    detached: true,
  });
  settler.on('error', () => {});
  settler.stdin.on('error', () => {});
  settler.stdin.end('ledger\n');
  settler.unref();
};
