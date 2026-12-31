import type { IsoDuration } from 'iso-time';

import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleTriggKind } from '@src/domain.objects/RoleTrigg';

import type { MechGateFlagOf } from './MECH_GATE_FLAGS';

/**
 * .what = what an invocation is on, and what the gate has to know of that kind alone
 *
 * .note = `invoke` is a trigg's call as its role wrote it. a direct call has none here: what a person
 *   typed may have a secret in it, and is never written down
 */
export type MechGateTrigg =
  | { kind: 'call' }
  | {
      kind: 'cron';
      address: `cron://${string}`;
      invoke: string;
      role: RoleLinkRef;
      trigg8: string;
    }
  | {
      kind: 'sock';
      address: `sock://${string}`;
      invoke: string;
      role: RoleLinkRef;
      trigg8: string;

      /** may a key that this one breaks strike its skill? a later try of one event may not */
      strikes: 'yes' | 'no';
    }
  | {
      kind: 'hook';
      address: `hook://${string}`;
      invoke: string;
      role: RoleLinkRef;

      /** a guard can deny a tool call; a plain one can't */
      hook: 'guard' | 'plain';
      timeout: IsoDuration | null;

      /** what is left of its event's time */
      within: IsoDuration | null;

      /** the private dir of a hook that is a plain command: its own, or that of the one it is inside */
      dir: { shell: string } | { under: string } | null;
    };

/**
 * .what = one invocation, as a gate is asked to take it
 */
export interface MechGateAsk {
  tree: string;

  /** the address of a skill, or of a hook's plain command */
  skill: string;
  trigg: MechGateTrigg;

  /** the serial of the clone it is of */
  clone: string | null;

  /** its own stderr, in pieces, or a pipe for a person's words and one for its invoker's */
  words: 'stderr' | { say: number; verdict: number };

  /** a program to start, or a process that sleeps till `go` is written */
  how:
    | { kind: 'start'; command: [string, ...string[]] }
    | { kind: 'join'; pid: number; go: string };
}

/**
 * .what = one invocation → the gate's command line for it, its mode first
 * .why = a flag that isn't its trigg's makes the gate refuse the whole line, and the invocation goes on
 *   with no budget. so each kind gives a value for each flag of its own, or it won't compile (F294)
 */
export const asMechGateArgs = (input: MechGateAsk): string[] => {
  const { how } = input;
  const flags = asFlagWords(getAllFlagsOf(input));
  if (how.kind === 'join')
    return ['join', ...flags, '--pid', String(how.pid), '--go', how.go];
  return ['start', ...flags, '--', ...how.command];
};

/** what stands after each flag: naught, for one that stands alone; null, for one that is left out */
type FlagsOf<K extends 'call' | RoleTriggKind> = Record<
  MechGateFlagOf<K>,
  string[] | null
>;

const getAllFlagsOf = (
  input: MechGateAsk,
): FlagsOf<'call'> | FlagsOf<'cron'> | FlagsOf<'sock'> | FlagsOf<'hook'> => {
  const { trigg, words } = input;
  const any = {
    tree: [input.tree],
    skill: [input.skill],
    clone: input.clone === null ? null : [input.clone],
    words: words === 'stderr' ? [] : null,
    say: words === 'stderr' ? null : [String(words.say)],
    verdict: words === 'stderr' ? null : [String(words.verdict)],
  };
  if (trigg.kind === 'call')
    return {
      ...any,
      trigg: ['call'],
      invoke: ['-'],
      role: null,
    } satisfies FlagsOf<'call'>;

  const ofTrigg = {
    ...any,
    trigg: [trigg.address],
    invoke: [trigg.invoke],
    role: [`${trigg.role.repo}/${trigg.role.role}`],
  };
  if (trigg.kind === 'cron')
    return { ...ofTrigg, trigg8: [trigg.trigg8] } satisfies FlagsOf<'cron'>;
  if (trigg.kind === 'sock')
    return {
      ...ofTrigg,
      trigg8: [trigg.trigg8],
      strikes: trigg.strikes === 'no' ? ['no'] : null,
    } satisfies FlagsOf<'sock'>;
  const { dir } = trigg;
  return {
    ...ofTrigg,
    plain: trigg.hook === 'plain' ? [] : null,
    timeout: asSeconds(trigg.timeout),
    within: asSeconds(trigg.within),
    shell: dir && 'shell' in dir ? [dir.shell] : null,
    under: dir && 'under' in dir ? [dir.under] : null,
  } satisfies FlagsOf<'hook'>;
};

const asFlagWords = (flags: Record<string, string[] | null>): string[] =>
  Object.entries(flags).flatMap(([name, after]) =>
    after === null ? [] : [`--${name}`, ...after],
  );

/**
 * .what = the gate takes a span as seconds
 * .note = a direct call has no span, and each `rhx` pays for what is loaded here, so this one is loaded late
 */
const asSeconds = (span: IsoDuration | null): string[] | null => {
  if (span === null) return null;
  const { toMilliseconds } =
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    require('iso-time') as typeof import('iso-time');
  return [String(toMilliseconds(span) / 1000)];
};
