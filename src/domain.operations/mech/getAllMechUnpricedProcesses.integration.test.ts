import { genTempDir, given, then } from 'test-fns';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllMechUnpricedProcesses } from './getAllMechUnpricedProcesses';

/**
 * .what = one stand-in `/proc/<pid>`: its stat line and its cgroup
 * .note = the stat fields after the comm: status ppid, nine fields, then utime and stime in ticks
 */
const setFakeProc = (input: {
  procDir: string;
  pid: number;
  comm: string;
  ppid: number;
  ticks: number;
  cgroup: string;
}): void => {
  const dir = join(input.procDir, `${input.pid}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, 'stat'),
    `${input.pid} (${input.comm}) S ${input.ppid} 0 0 0 0 0 0 0 0 0 ${input.ticks} 0 0 0\n`,
  );
  writeFileSync(join(dir, 'cgroup'), `0::${input.cgroup}\n`);
};

const SEAT = '/user.slice/user-1000.slice/session-3.scope';

describe('getAllMechUnpricedProcesses', () => {
  given(
    '[case1] a seat with a hand-started loop, a unit process, and the census line',
    () => {
      then(
        'only the loop of the seat is named, never the census or a unit',
        () => {
          const procDir = join(
            genTempDir({ slug: 'mech-unpriced-procs' }),
            'proc',
          );
          setFakeProc({
            procDir,
            pid: 10,
            comm: 'bash',
            ppid: 1,
            ticks: 100,
            cgroup: SEAT,
          });
          setFakeProc({
            procDir,
            pid: 20,
            comm: 'node',
            ppid: 10,
            ticks: 50,
            cgroup: SEAT,
          });
          setFakeProc({
            procDir,
            pid: 21,
            comm: 'child of census',
            ppid: 20,
            ticks: 5,
            cgroup: SEAT,
          });
          setFakeProc({
            procDir,
            pid: 30,
            comm: 'loop sh',
            ppid: 1,
            ticks: 1250,
            cgroup: SEAT,
          });
          setFakeProc({
            procDir,
            pid: 40,
            comm: 'watcher',
            ppid: 1,
            ticks: 9000,
            cgroup:
              '/user.slice/user-1000.slice/user@1000.service/app.slice/watcher.service',
          });
          expect(getAllMechUnpricedProcesses({ procDir, selfPid: 20 })).toEqual(
            [{ comm: 'loop sh', pid: 30, cpuS: 12 }],
          );
        },
      );
    },
  );

  given('[case2] a census that runs inside a unit', () => {
    then('it names none: there is no seat to read', () => {
      const procDir = join(
        genTempDir({ slug: 'mech-unpriced-in-unit' }),
        'proc',
      );
      setFakeProc({
        procDir,
        pid: 20,
        comm: 'node',
        ppid: 1,
        ticks: 1,
        cgroup: '/user.slice/user@1000.service/app.slice/poll.service',
      });
      setFakeProc({
        procDir,
        pid: 30,
        comm: 'loop',
        ppid: 1,
        ticks: 1,
        cgroup: SEAT,
      });
      expect(getAllMechUnpricedProcesses({ procDir, selfPid: 20 })).toEqual([]);
    });
  });

  given('[case3] a host with no /proc', () => {
    then('it names none', () => {
      expect(
        getAllMechUnpricedProcesses({
          procDir: '/nonexistent/proc',
          selfPid: 1,
        }),
      ).toEqual([]);
    });
  });
});
