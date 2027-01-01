/**
 * .what = source api keys from keyrack into process.env, once per jest run
 * .why =
 *   - mint the test-fns autoprune run id, so temp dirs are reclaimed at teardown
 *   - prevent time wasted on tests that fail due to absent api keys
 *   - prevent agents from quit when they have access to credentials
 *
 * .note = a globalSetup, never a setupFilesAfterEnv: `keyrack.source` spawns a full
 *   `rhx keyrack get --for repo` child (~20s on a loaded box). per suite file, that was paid once
 *   per file; here it is paid once per run. the env it sets reaches every suite — in-band suites
 *   share this process, and a forked worker inherits its env
 * .note = hardcoded to --owner ehmpath because we expect only ehmpaths to work in this repo
 * .note = keyrack already prefers passthrough (checks env vars first)
 * .note = mode 'lenient' — acceptance tests self-provision credentials per-subprocess (isolated
 *   HOME, fixtures, a local SSM stand-in), so this global source is a best-effort convenience, not
 *   a hard gate. a strict source would exit(2) the WHOLE suite whenever any env.test key (e.g. the
 *   SSO-backed AWS_PROFILE) is locked on an unattended host — even though no acceptance test reads
 *   it. lenient injects whatever is unlocked and skips the rest, so a test that truly needs a
 *   credential fails in that test with a legible error (never a blanket global halt). on CI the
 *   credentials are present, so behaviour is unchanged. mirrors the lenient source in useKeyrack.
 */
// eslint-disable-next-line import/no-default-export
export default async (globalConfig: {
  globalTeardown?: string | null;
}): Promise<void> => {
  // the run's temp-dir reclaim (mint the autoprune id before workers fork, and reclaim on a
  // signal); jest allows one globalSetup, so we compose it
  const { setAutopruneForRun } = await import(
    './src/.test/infra/setAutopruneForRun'
  );
  await setAutopruneForRun({ globalConfig });

  // npm names a release as `latest` minutes before it serves the file (#978). a one-day release age
  // makes pnpm skip a release that young, so `@latest` falls back to the newest settled one.
  // set before the fork, so each worker and each cli a suite spawns inherits it. measured on pnpm
  // 10.24.0: `rhachet@latest` landed the newest release past the age, and an exact pin to a younger
  // one failed loud with ERR_PNPM_NO_MATCHING_VERSION
  process.env.npm_config_minimum_release_age = '1440';

  // source api keys into process.env
  const { keyrack } = await import('rhachet/keyrack');
  keyrack.source({ env: 'test', owner: 'ehmpath', mode: 'lenient' });
};
