import type { MechSystemctl } from './getOneMechSystemctl';

/**
 * .what = whether this host has a user systemd manager that answers
 * .why = the unit verbs move user units; a host with none (macos, a container, ci) must refuse
 *   loud, never no-op (F6)
 *
 * .note = `show-environment` is the cheapest call that needs a live user manager
 */
export const isMechSystemdReachable = (
  _input: Record<string, never>,
  context: { systemctl: MechSystemctl },
): boolean => context.systemctl({ args: ['show-environment'] }).status === 0;
