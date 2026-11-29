import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

/**
 * .what = each new subcommand, the path to its `--help`, and the options its help names
 */
const SUBCOMMANDS: Array<{ path: string[]; options: string[] }> = [
  { path: ['roles', 'mech'], options: ['cost', 'ledger', 'measure', 'quarantine', 'units'] },
  { path: ['roles', 'mech', 'quarantine'], options: ['get', 'del'] },
  { path: ['roles', 'mech', 'units'], options: ['install', 'strike', 'poll', 'census'] },
  { path: ['roles', 'mech', 'cost'], options: ['--kind', '--min-runs', '--output'] },
  { path: ['roles', 'mech', 'ledger'], options: ['--days', '--output'] },
  { path: ['roles', 'mech', 'measure'], options: ['--hook', '--corpus', '--runs', '--output'] },
  { path: ['roles', 'mech', 'quarantine', 'get'], options: ['--mech', '--output'] },
  { path: ['roles', 'mech', 'quarantine', 'del'], options: ['--mech', '--trial', '--mode'] },
  { path: ['roles', 'mech', 'units', 'install'], options: ['--mode', '--enable'] },
  { path: ['roles', 'mech', 'units', 'strike'], options: ['--unit'] },
  { path: ['roles', 'mech', 'units', 'poll'], options: [] },
  { path: ['roles', 'mech', 'units', 'census'], options: ['--unit'] },
  { path: ['intake', 'capture'], options: ['--when'] },
  { path: ['intake', 'read'], options: ['--consumer', '--output'] },
  { path: ['intake', 'ack'], options: ['--consumer', '--through'] },
  { path: ['intake', 'get'], options: [] },
];

describe('rhachet roles mech and intake --help', () => {
  given('[case1] each new subcommand', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'minimal' }),
    );

    SUBCOMMANDS.forEach((subcommand) => {
      const name = subcommand.path.join(' ');

      when(`[t0] ${name} --help`, () => {
        const result = useBeforeAll(async () =>
          invokeRhachetCliBinary({
            args: [...subcommand.path, '--help'],
            cwd: repo.path,
          }),
        );

        then('it exits 0, names its usage and each option', () => {
          expect(result.status).toEqual(0);
          expect(result.stderr).toEqual('');
          expect(result.stdout).toContain(`Usage: rhachet ${name}`);
          subcommand.options.forEach((option) => {
            expect(result.stdout).toContain(option);
          });
        });

        then('the help renders as snapshotted — on STDOUT', () => {
          expect(asSnapshotSafe(result.stdout)).toMatchSnapshot('stdout-help');
        });
      });
    });
  });
});
