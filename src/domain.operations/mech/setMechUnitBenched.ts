import type { MechUnitLine } from './asMechUnitLinesOfFiles';
import { asMechUnitTimerOfLine } from './asMechUnitTimerOfLine';
import { asSystemdPropsOfShow } from './asSystemdPropsOfShow';
import type { MechSystemctl } from './getOneMechSystemctl';

/**
 * .what = bench one unit: stop it, and mask what would start it again
 * .why = a benched hook is skipped by the dispatcher; a unit has no dispatcher, so its own manager
 *   must refuse to start it until the marker is lifted
 *
 * .note = a cron with a loaded timer has its timer masked and stopped: the service is free to run
 *   by hand, yet never on schedule
 * .note = a daemon, or a cron with no loaded timer, has the service itself masked, so `Restart=`
 *   cannot start it again
 * .note = `isNoBlock` is true inside the unit's own `ExecStopPost`, where a waited stop would wait
 *   on itself
 * .note = idempotent: a mask and a stop of a unit already masked and stopped change naught
 */
export const setMechUnitBenched = (
  input: { line: MechUnitLine; isNoBlock: boolean },
  context: { systemctl: MechSystemctl },
): void => {
  const timer = asMechUnitTimerOfLine({ line: input.line });
  const isTimerLoaded =
    asSystemdPropsOfShow({
      text: context.systemctl({ args: ['show', '-p', 'LoadState', timer] })
        .stdout,
    }).LoadState === 'loaded';

  // the timer, where one starts the unit
  if (isTimerLoaded) {
    context.systemctl({ args: ['mask', timer] });
    context.systemctl({ args: ['stop', timer] });
  }

  // the service itself, where no timer does
  if (input.line.kind !== 'cron' || !isTimerLoaded)
    context.systemctl({ args: ['mask', input.line.unit] });

  // the run in flight
  context.systemctl({
    args: ['stop', ...(input.isNoBlock ? ['--no-block'] : []), input.line.unit],
  });
};
