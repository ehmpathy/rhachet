import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechCallLines } from '@src/domain.operations/mech/text/asMechCallLines';
import type { CgroupDelegated } from '@src/infra/cgroup/getOneCgroupDelegated';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import type { MechGateUnable } from './asMechInvocationOutcomeOfWords';
import type { MechGateLack } from './gate/getOneMechGatePath';

/**
 * .what = why no gate watched an invocation: none is here, or it said that it can't
 *
 * .note = `foreign`: it is here, and built for another kind of cpu, so it never came up to say so
 */
export type MechUnwatchedCause = MechGateLack | MechGateUnable | 'foreign';

/**
 * .what = what is told of an invocation that has a budget, and that this box could set no limit on
 * .why = its author wrote a limit and counts on it. so whoever ran it learns that none was there, and how to
 *   have one (F175)
 */
export const asMechUnwatchedText = (input: {
  skill: string;

  /** what its trigg runs, for a hook that its address names by a hash; null for a call by hand */
  call: string | null;
  cause: MechUnwatchedCause;
  delegated: CgroupDelegated;

  /** the seat's own place in the kernel's tree; null where it has none */
  seat: string | null;
  uid: number | null;
}): string => {
  const { why, nodes } = asToldOf(input);
  return [
    `👉 rhx ${asMechName({ address: input.skill })} ran unwatched: ${why}, so no limit binds it`,
    ...asTreeNodeLines({
      nodes: [`skill = ${input.skill}`, ...asMechCallLines(input), ...nodes],
      indent: '   ',
    }),
    '',
  ].join('\n');
};

const REPORT =
  'solve = run it again. where that says the same, report it at https://github.com/ehmpathy/rhachet/issues';

const asToldOf = (
  input: Parameters<typeof asMechUnwatchedText>[0],
): { why: string; nodes: string[] } => {
  const { cause, delegated, seat, uid } = input;
  if (cause === 'arch')
    return {
      why: 'rhachet has no gate for this kind of box',
      nodes: ['needed = linux on x64'],
    };
  if (cause === 'absent')
    return {
      why: 'this install of rhachet has no gate in its bin/',
      nodes: ['solve = install rhachet anew'],
    };
  if (cause === 'foreign')
    return {
      why: 'its gate is built for another kind of cpu than this box has',
      nodes: [
        'needed = a gate for x64',
        'solve = take node_modules away, and install it on this box. a copy from another box has the gate of that one',
      ],
    };
  if (cause === 'no-runtime-dir')
    return {
      why: 'there is no runtime dir that it may write in',
      nodes: [
        `needed = $XDG_RUNTIME_DIR, or /run/user/${uid ?? '<uid>'}`,
        'solve = start the seat from a login of its own user, as by ssh',
      ],
    };
  if (delegated.root === null && delegated.why === 'no-tree')
    return {
      why: 'this kernel has no cgroup v2 tree',
      nodes: ['needed = ubuntu 22.04 or later, with cgroup v2'],
    };
  if (delegated.root === null)
    return {
      why: "this seat is outside the user's delegated cgroup tree",
      nodes: [
        `seat cgroup = ${seat ?? '/'}`,
        `needed = /user.slice/user-${uid}.slice/user@${uid}.service/…`,
        'solve = start the seat from tmux, or via systemd-run --user --scope <shell>',
      ],
    };
  if (cause === 'flags')
    return {
      why: 'its gate could not start',
      nodes: [
        `cause = ${SAID_BY_GATE[cause]}`,
        'solve = install rhachet anew, so that its gate and this code are of one version',
      ],
    };
  return {
    why: 'its gate could not start',
    nodes: [`cause = ${SAID_BY_GATE[cause]}`, REPORT],
  };
};

/** what a gate that never began made known of itself */
const SAID_BY_GATE: Record<MechGateUnable, string> = {
  silent: 'not known, since it said no word of why',
  flags: 'it could not read what it was asked to do',
  'no-node': "it could not make a place of its own in the kernel's tree",
  'no-runtime-dir': 'there is no runtime dir that it may write in',
  'no-start': 'it could not start what it was to run',
};
