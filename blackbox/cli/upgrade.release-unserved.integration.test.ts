import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import {
  maskInstallOutput,
  maskNodeVersion,
  stripAnsiCodes,
} from '@/blackbox/.test/infra/asUpgradeSnapshotMasks';
import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

/**
 * .what = the release npm names and does not yet serve, as a human meets it through the compiled
 *   binary
 * .why = a `pnpm` stub on PATH prints the exact line of run 53004349761, so the case reaches no
 *   network and needs no real lag (`rule.require.hermetic-tests`). a stub stands for the package
 *   manager, so this is an integration test, never an acceptance one
 *   (`rule.forbid.faked-or-quarantined-acceptance`)
 * .note = the stub proves the argv the cli sends, the branch it takes, and the frame it renders. it
 *   cannot prove the words the real package manager prints. that proof is `src/.test/pnpmActsOnReleaseAge`,
 *   where a real pnpm meets a real 404 and the classifier reads its real output
 */

/**
 * .what = a `pnpm` stub dir that answers the install call of `rhx upgrade` and refuses the rest
 * .why = a stub that accepts any argv proves naught of the argv the cli sends. this one
 *   answers `--version`, and an `add` or `install` that names rhachet; any other call exits 2
 *   with its argv printed, so a malformed call reddens the case
 */
const genPnpmStub = (input: { slug: string; onInstall: string[] }): string => {
  const dir = genTempDir({ slug: input.slug });
  writeFileSync(
    join(dir, 'pnpm'),
    [
      '#!/bin/sh',
      'if [ "$1" = "--version" ]; then echo 10.24.0; exit 0; fi',
      'case "$1" in',
      '  add|install)',
      '    case "$*" in',
      '      *rhachet*) ;;',
      '      *) echo "pnpm stub: no rhachet in argv: $*" >&2; exit 2 ;;',
      '    esac ;;',
      '  *) echo "pnpm stub: unexpected argv: $*" >&2; exit 2 ;;',
      'esac',
      ...input.onInstall,
      'exit 1',
      '',
    ].join('\n'),
    { mode: 0o755 },
  );
  return dir;
};

describe('rhachet upgrade, a release npm does not yet serve', () => {
  given('[case1] npm names a release whose tarball it does not yet serve', () => {
    const repo = useBeforeAll(async () =>
      await genTestTempRepo({ fixture: 'without-roles-packages' }),
    );

    when('[t0] rhachet upgrade meets the tarball 404', () => {
      const result = useBeforeAll(async () => {
        const stubDir = genPnpmStub({
          slug: 'pnpm-tarball-404',
          onInstall: [
            'echo "ERR_PNPM_FETCH_404  GET https://registry.npmjs.org/rhachet/-/rhachet-1.55.3.tgz: Not Found - 404" >&2',
          ],
        });
        return invokeRhachetCliBinary({
          args: ['upgrade'],
          cwd: repo.path,
          env: { PATH: `${stubDir}:${process.env.PATH}` },
          logOnError: false,
        });
      });

      then('it exits 1, a retry cures it, so the caller did no wrong', () => {
        expect(result.status).toEqual(1);
      });

      then('the human reads the release and what to do, never a false cure', () => {
        expect(result.stderr).toContain('MalfunctionError');
        expect(result.stderr).toContain(
          'rhachet@1.55.3 is published, and npm does not serve its file yet',
        );
        expect(result.stderr).toContain('retry `rhx upgrade` in fifteen minutes');
        expect(result.stderr).not.toContain('does not exist');
        expect(result.stderr).not.toContain('is spelt');
      });

      then('the failure a human reads is locked to a snapshot', () => {
        expect(
          maskInstallOutput(
            maskNodeVersion(stripAnsiCodes(asSnapshotSafe(result.stderr))),
          ),
        ).toMatchSnapshot();
      });
    });
  });

  // the suites cure of #978 sets `npm_config_minimum_release_age` once, in the acceptance
  //   globalSetup, and relies on the cli to pass it on to the pnpm it runs. this case pins the
  //   second link: a pnpm stub prints the value it sees
  given('[case2] a release age is set in the env of the cli', () => {
    const repo = useBeforeAll(async () =>
      await genTestTempRepo({ fixture: 'without-roles-packages' }),
    );

    when('[t0] rhachet upgrade runs its package manager', () => {
      const result = useBeforeAll(async () => {
        const stubDir = genPnpmStub({
          slug: 'pnpm-age-probe',
          onInstall: [
            'echo "pnpm saw release age=$npm_config_minimum_release_age" >&2',
          ],
        });
        return invokeRhachetCliBinary({
          args: ['upgrade'],
          cwd: repo.path,
          env: {
            PATH: `${stubDir}:${process.env.PATH}`,
            npm_config_minimum_release_age: '1440',
          },
          logOnError: false,
        });
      });

      then('the pnpm it runs sees the same release age', () => {
        expect(result.stderr).toContain('pnpm saw release age=1440');
      });
    });
  });
});
