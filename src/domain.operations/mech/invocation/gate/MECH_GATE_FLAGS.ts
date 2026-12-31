import type { RoleTriggKind } from '@src/domain.objects/RoleTrigg';

/**
 * .what = the flags that a gate takes of one invocation, by the kind of trigg it is on
 * .why = which of them fit is said once, so one that the gate would refuse can't be written by
 *   `asMechGateArgs` (F294)
 *
 * .note = the gate reads the same table in `args.rs`, and a test has it read a line of each kind
 * .note = what a flag is for stands in contract 8 of the blueprint
 */
export const MECH_GATE_FLAGS = {
  any: [
    'tree',
    'skill',
    'trigg',
    'invoke',
    'role',
    'clone',
    'words',
    'say',
    'verdict',
  ],
  call: [],
  cron: ['trigg8'],
  sock: ['trigg8', 'strikes'],
  hook: ['plain', 'timeout', 'within', 'shell', 'under'],
} as const satisfies Record<'any' | 'call' | RoleTriggKind, readonly string[]>;

/**
 * .what = a flag that fits an invocation on one kind of trigg
 */
export type MechGateFlagOf<K extends 'call' | RoleTriggKind> =
  | (typeof MECH_GATE_FLAGS)['any'][number]
  | (typeof MECH_GATE_FLAGS)[K][number];
