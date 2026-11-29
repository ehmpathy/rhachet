import { asSystemdPropsOfShow } from './asSystemdPropsOfShow';

/**
 * .what = a whole number field of systemd, or null where absent or no whole number
 */
const asWholeOf = (value: string | null): number | null =>
  value !== null && /^\d+$/.test(value) ? Number(value) : null;

/**
 * .what = the cost of the run of a unit that just ended, from its own systemd accounts
 * .why = a unit runs outside any dispatcher; its cgroup is the meter, so the run is read from it
 *
 * .note = `cpu` is CPUUsageNSec of the unit's cgroup in ms, children included; -1 where unread
 * .note = `wall` is exec start to exec exit in ms; -1 where unread
 * .note = `exit` is ExecMainStatus where ExecMainCode is 1 (it exited), else 128 + the signal; -1
 *   where unread
 * .note = `isTimeout` is a Result of `timeout`: systemd cut the run
 */
export const asMechUnitRunOfShow = (input: {
  text: string;
}): { cpu: number; wall: number; exit: number; isTimeout: boolean } => {
  const props = asSystemdPropsOfShow({ text: input.text });
  const nsec = asWholeOf(props.CPUUsageNSec ?? null);
  const start = asWholeOf(props.ExecMainStartTimestampMonotonic ?? null);
  const end = asWholeOf(props.ExecMainExitTimestampMonotonic ?? null);
  const status = asWholeOf(props.ExecMainStatus ?? null);
  const isWallRead =
    start !== null && end !== null && start > 0 && end >= start;
  const isExited = props.ExecMainCode === '1';
  return {
    cpu: nsec === null ? -1 : Math.floor(nsec / 1_000_000),
    wall: isWallRead ? Math.floor((end - start) / 1000) : -1,
    exit: status === null ? -1 : isExited ? status : 128 + status,
    isTimeout: props.Result === 'timeout',
  };
};
