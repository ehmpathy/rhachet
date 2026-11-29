import type { MechUnitLine } from './asMechUnitLinesOfFiles';
import { asMechUnitTimerOfLine } from './asMechUnitTimerOfLine';
import type { MechSystemctl } from './getOneMechSystemctl';

/**
 * .what = restore one benched unit: unmask it and its timer, then start what runs it
 * .why = a lift of a unit's marker is half done until its manager may start it again
 *
 * .note = a cron gets its timer started; a daemon gets its service restarted
 * .note = the read-back is `is-enabled` of the service: a value that leads with `masked` means
 *   the unmask did not take, and the caller must say so
 * .note = idempotent: an unmask of a unit not masked changes naught
 */
export const setMechUnitReleased = (
  input: { line: MechUnitLine },
  context: { systemctl: MechSystemctl },
): { enabled: string; isMasked: boolean } => {
  const timer = asMechUnitTimerOfLine({ line: input.line });
  context.systemctl({ args: ['unmask', input.line.unit, timer] });

  // what runs it, by its kind
  if (input.line.kind === 'cron') context.systemctl({ args: ['start', timer] });
  if (input.line.kind === 'daemon')
    context.systemctl({ args: ['restart', input.line.unit] });

  // the read-back
  const enabled = context
    .systemctl({
      args: ['is-enabled', input.line.unit],
    })
    .stdout.trim();
  return { enabled, isMasked: enabled.startsWith('masked') };
};
