import { MalfunctionError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { join } from 'node:path';
import { getOneMechTrialOutcome } from './getOneMechTrialOutcome';

describe('getOneMechTrialOutcome', () => {
  given('[case1] a repo dir that is real', () => {
    when(
      '[t0] a trial of a command that spends naught runs in real bash',
      () => {
        then('every run is within its line', () => {
          const repoPath = genTempDir({ slug: 'mech-trial-real' });
          const outcome = getOneMechTrialOutcome(
            {
              command: ':',
              bounds: { cpu: 5_000, wall: 50_000 },
              runs: 2,
              payloadPath: '/dev/null',
              repoPath,
            },
            { isBoxLoaded: () => false },
          );
          expect(outcome.baseline.runs).toEqual(5);
          expect(outcome.runs).toHaveLength(2);
          outcome.runs.forEach((run) => expect(run.over).toEqual(null));
        });
      },
    );
  });

  given('[case2] a repo dir that is absent, so no run can start', () => {
    when('[t0] a trial runs', () => {
      then(
        'it fails loud, never a measure of zero that lifts the line',
        async () => {
          const repoPath = join(
            genTempDir({ slug: 'mech-trial-absent' }),
            'absent',
          );
          const error = await getError(async () =>
            getOneMechTrialOutcome(
              {
                command: ':',
                bounds: { cpu: 5_000, wall: 50_000 },
                runs: 2,
                payloadPath: '/dev/null',
                repoPath,
              },
              { isBoxLoaded: () => false },
            ),
          );
          expect(error).toBeInstanceOf(MalfunctionError);
          expect(error.message).toContain('the trial run could not start');
        },
      );
    });
  });
});
