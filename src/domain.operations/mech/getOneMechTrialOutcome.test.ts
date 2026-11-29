import { given, then, useThen, when } from 'test-fns';

import {
  getOneMechTrialOutcome,
  type MechTrialRunOnce,
} from './getOneMechTrialOutcome';

/**
 * .what = a stand-in runner: the baseline command costs 10 ms cpu and 20 ms wall; the hook command
 *   costs what the case says, in order of its runs
 */
const genRunOnce = (input: {
  runs: Array<{ cpu: number; wall: number; isTimeout: boolean }>;
}): { runOnce: MechTrialRunOnce; commands: string[] } => {
  const commands: string[] = [];
  const queue = [...input.runs];
  const runOnce: MechTrialRunOnce = ({ command }) => {
    commands.push(command);
    if (command !== 'bash ./guard.sh')
      return { cpu: 10, wall: 20, isTimeout: false };
    return queue.shift() ?? { cpu: 10, wall: 20, isTimeout: false };
  };
  return { runOnce, commands };
};

const INPUT = {
  command: 'bash ./guard.sh',
  bounds: { cpu: 40, wall: 100 },
  payloadPath: '/dev/null',
  repoPath: '/repo',
};

describe('getOneMechTrialOutcome', () => {
  given('[case1] three runs under the line', () => {
    when('[t0] the trial runs', () => {
      const scene = useThen('it measures', () => {
        const stand = genRunOnce({
          runs: Array.from({ length: 3 }, () => ({
            cpu: 30,
            wall: 60,
            isTimeout: false,
          })),
        });
        return {
          ...stand,
          outcome: getOneMechTrialOutcome(
            { ...INPUT, runs: 3 },
            { runOnce: stand.runOnce, isBoxLoaded: () => false },
          ),
        };
      });

      then('the baseline is five runs of the file named by /dev/null', () => {
        expect(scene.outcome.baseline).toEqual({ runs: 5, cpu: 10, wall: 20 });
        expect(scene.commands.slice(0, 5)).toEqual(
          Array.from({ length: 5 }, () => 'bash /dev/null'),
        );
      });

      then('each run is net of the baseline, and none is over', () => {
        expect(scene.outcome.runs).toEqual(
          Array.from({ length: 3 }, () => ({ cpu: 20, wall: 40, over: null })),
        );
      });
    });
  });

  given('[case2] one run past each bound', () => {
    then('a cpu past the line reads over on cpu', () => {
      const { runOnce } = genRunOnce({
        runs: [{ cpu: 60, wall: 30, isTimeout: false }],
      });
      expect(
        getOneMechTrialOutcome(
          { ...INPUT, runs: 1 },
          { runOnce, isBoxLoaded: () => false },
        ).runs,
      ).toEqual([{ cpu: 50, wall: 10, over: 'cpu' }]);
    });

    then(
      'a wall past the line on a box with a free core reads over on wall',
      () => {
        const { runOnce } = genRunOnce({
          runs: [{ cpu: 20, wall: 220, isTimeout: false }],
        });
        expect(
          getOneMechTrialOutcome(
            { ...INPUT, runs: 1 },
            { runOnce, isBoxLoaded: () => false },
          ).runs,
        ).toEqual([{ cpu: 10, wall: 200, over: 'wall' }]);
      },
    );

    then(
      'the same wall on a loaded box is spared, under 5 times its line',
      () => {
        const { runOnce } = genRunOnce({
          runs: [{ cpu: 20, wall: 220, isTimeout: false }],
        });
        expect(
          getOneMechTrialOutcome(
            { ...INPUT, runs: 1 },
            { runOnce, isBoxLoaded: () => true },
          ).runs,
        ).toEqual([{ cpu: 10, wall: 200, over: null }]);
      },
    );

    then('a wall past 5 times its line reads over at any load', () => {
      const { runOnce } = genRunOnce({
        runs: [{ cpu: 20, wall: 620, isTimeout: false }],
      });
      expect(
        getOneMechTrialOutcome(
          { ...INPUT, runs: 1 },
          { runOnce, isBoxLoaded: () => true },
        ).runs,
      ).toEqual([{ cpu: 10, wall: 600, over: 'wall' }]);
    });

    then('a cut run reads over on timeout, before any bound', () => {
      const { runOnce } = genRunOnce({
        runs: [{ cpu: 90, wall: 900, isTimeout: true }],
      });
      expect(
        getOneMechTrialOutcome(
          { ...INPUT, runs: 1 },
          { runOnce, isBoxLoaded: () => false },
        ).runs,
      ).toEqual([{ cpu: 80, wall: 880, over: 'timeout' }]);
    });
  });
});
