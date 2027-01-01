import { ConstraintError, MalfunctionError } from 'helpful-errors';

import type {
  KeyrackGrantMechanism,
  KeyrackGrantMechanismAdapter,
  KeyrackHostVaultAdapter,
  KeyrackKeyHostMetaAwsConfig,
} from '@src/domain.objects/keyrack';
import { KeyrackKeyGrant } from '@src/domain.objects/keyrack';
import { asAwsProfileExportCliErrorText } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/asAwsProfileExportCliErrorText';
import { createSsoLoginFailureError } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/createSsoLoginFailureError';
import { delAwsProfileExport } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/delAwsProfileExport';
import { delAwsSsoLoginInflightIfEnded } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/delAwsSsoLoginInflightIfEnded';
import { emitSsoGateInvalid } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/emitSsoGateInvalid';
import { genAwsProfileExport } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/genAwsProfileExport';
import {
  genProofContextViaExportCache,
  getOneAwsSsoSessionProof,
} from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/getOneAwsSsoSessionProof';
import { invokeAwsSsoLogin } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin';
import { asAwsSsoDeviceLastGoodWords } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin/asAwsSsoDeviceLastGoodWords';
import { asAwsSsoLoginByHandArgv } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin/asAwsSsoLoginByHandArgv';
import { assertAwsCliOnPath } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin/assertAwsCliOnPath';
import { isBrowserOpenable } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin/isBrowserOpenable';
import { mechAdapterAwsSso } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/mechAdapterAwsSso';
import {
  getAwsSsoProfileConfig,
  logoutAwsSsoSession,
} from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/setupAwsSsoProfile';
import {
  createSsoTimeoutError,
  isSsoTimeout,
} from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/withSsoTimeout';
import { asSsoLoginRefusalLine } from '@src/domain.operations/keyrack/adapters/vaults/aws.config/asSsoLoginRefusalLine';
import { asSsoLoginSponsorAsk } from '@src/domain.operations/keyrack/adapters/vaults/aws.config/asSsoLoginSponsorAsk';
import { asKeyrackSlugParts } from '@src/domain.operations/keyrack/asKeyrackSlugParts';
import { inferKeyGrade } from '@src/domain.operations/keyrack/grades/inferKeyGrade';
import { inferKeyrackMechForSet } from '@src/domain.operations/keyrack/inferKeyrackMechForSet';
import { assertKeyrackReachAbsent } from '@src/domain.operations/keyrack/reach/assertKeyrackReachAbsent';
import { KEYRACK_UNLOCK_AWAITS_APPROVAL } from '@src/domain.operations/keyrack/session/isKeyrackUnlockAwaitsApproval';
import { getLocalTimeZone } from '@src/infra/getLocalTimeZone';

import { exec } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

/**
 * .what = lookup mech adapter by mechanism name
 * .why = vault needs to call mech.deliverForGet for secret transformation
 */
const getMechAdapter = (
  mech: KeyrackGrantMechanism,
): KeyrackGrantMechanismAdapter => {
  const adapters: Partial<
    Record<KeyrackGrantMechanism, KeyrackGrantMechanismAdapter>
  > = {
    EPHEMERAL_VIA_AWS_SSO: mechAdapterAwsSso,
  };

  const adapter = adapters[mech];
  if (!adapter) {
    throw new MalfunctionError(`no adapter for mech: ${mech}`, { mech });
  }
  return adapter;
};

const execAsync = promisify(exec);

/**
 * .what = how long the per-unlock `aws sts get-caller-identity` may run before it is killed
 * .why = two minutes, the export's own hang guard; a healthy call takes seconds even on a loaded
 *   box, and an unbounded stall would hold the unlock forever
 */
const STS_IDENTITY_HANG_GUARD_MS = 120_000;

/**
 * .what = check if a profile exists in ~/.aws/config
 * .why = fail-fast on typos for --exid case (no active session required)
 *
 * .returns = true if profile section exists in config file
 */
const checkProfileExists = (profileName: string): boolean => {
  const configPath = join(homedir(), '.aws', 'config');
  if (!existsSync(configPath)) return false;
  const content = readFileSync(configPath, 'utf-8');
  // match either [profile name] or [name] (default profile)
  const profilePattern = new RegExp(
    `^\\[profile\\s+${profileName}\\]|^\\[${profileName}\\]`,
    'm',
  );
  return profilePattern.test(content);
};

/**
 * .what = extract the sso username from an aws caller-identity arn
 * .why = the username is the last segment of an assumed-role arn
 *        e.g. arn:aws:sts::123456789012:assumed-role/RoleName/username@domain
 */
const extractUsernameFromArn = (input: { arn: string }): string => {
  const segments = input.arn.split('/');
  return segments[segments.length - 1] ?? 'unknown';
};

/**
 * .what = validate SSO session via AWS SDK
 * .why = cache cannot be trusted:
 *        - export-credentials returns cached STS creds even when SSO expired
 *        - local cache misses remote revocation (admin disables session)
 *        - local cache misses format drift (AWS changes cache format)
 *        - SDK validates against AWS SSO servers = source of truth
 *        - see: https://github.com/aws/aws-cli/issues/9845
 *
 * .note = this is required because cache can lie (original defect)
 *
 * .returns = { valid: true, username } if session valid, { valid: false } if expired or invalid
 */
const validateSsoSession = async (
  profileName: string,
  options?: { onInvalidLevel?: 'info' | 'debug' },
): Promise<{ valid: true; username: string } | { valid: false }> => {
  // level for the gate-invalid log: debug by default (expired session is a
  // normal re-login trigger), info when the caller treats invalid as a failure
  const level = options?.onInvalidLevel ?? 'debug';

  // every gate below shells out to the aws cli; its absence is the caller's to fix by an install
  assertAwsCliOnPath({ profileName });

  // prove the portal session live: the sdk gate, then the cli's role-cred refresh
  // .note = the same proof the daemon's renew runs, kept in one operation so the two
  //         can never disagree on what "lapsed" means
  // .note = gate 2 reads through the single-flight export cache, so a burst of unlocks runs
  //         the cli once; a warm cache answers it with no cli run, while the sdk gate above
  //         and the sts call below still run on every call. a session revoked mid-life
  //         passes gate 2 until its cached entry nears expiry or a relock drops it
  const proof = await getOneAwsSsoSessionProof(
    { profileName, onInvalidLevel: level },
    genProofContextViaExportCache(),
  );
  if (!proof.live) return { valid: false };

  // sts call — only needed for username extraction, not validation
  // .note = fromSSO + export-credentials already validated, this extracts username from ARN
  // .note = the profile rides as one single-quoted shell word, so a `$(…)` in a manifest's profile
  //         name stays text; `exec` makes the shell replace itself with the cli, so the hang
  //         guard's kill reaches the cli itself and no orphan holds the pipe open
  try {
    const { stdout } = await execAsync(
      `exec aws sts get-caller-identity --profile '${profileName.split("'").join(`'\\''`)}'`,
      { timeout: STS_IDENTITY_HANG_GUARD_MS },
    );
    // .cast = aws sts json shape at external boundary; only Arn is consumed
    // .removal = drop the cast once an aws sdk typed client replaces the cli call
    const identity = JSON.parse(stdout) as { Arn: string };
    const username = extractUsernameFromArn({ arn: identity.Arn });
    return { valid: true, username };
  } catch (error) {
    // rethrow our own error types (code defects, invalid requests)
    if (error instanceof MalfunctionError) throw error;
    if (error instanceof ConstraintError) throw error;

    // a hang is no expired session: fail loud, never send the human to a re-login
    if ((error as { killed?: unknown })?.killed === true)
      throw new MalfunctionError('aws sts get-caller-identity hung', {
        profileName,
        hangGuardMs: STS_IDENTITY_HANG_GUARD_MS,
        hint: `run \`aws sts get-caller-identity --profile '${profileName}'\` by hand to see where it stalls`,
        // the unlock row names the retry first, then this hint for a recurrence, as the export's hang does
        hintAfterRetry: true,
      });

    // allow expected errors: command failed = session expired or profile invalid
    // .note = aws cli exits non-zero for expired sessions and invalid profiles
    if (error instanceof Error && 'code' in error) {
      emitSsoGateInvalid({ gate: 'sts', profileName, error, level });
      return { valid: false };
    }
    throw error;
  }
};

/**
 * .what = the command a caller re-runs to finish an unlock once the human approves
 * .why = a detached login exits 2 (F9); its hint must be a command the caller can paste
 *
 * .note = it names the one key, so the re-run finishes that key alone; an unlock of the
 *         whole env would re-walk every other key the human never asked about
 */
const asKeyrackUnlockRerun = (input: {
  slug: string | null;
  owner: string | null;
}): string => {
  const parts = input.slug ? asKeyrackSlugParts({ slug: input.slug }) : null;
  const ownerFlag =
    input.owner && input.owner !== 'default' ? ` --owner ${input.owner}` : '';
  const envFlag = parts ? ` --env ${parts.env}` : '';
  const keyFlag = parts ? ` --key ${parts.keyName}` : '';
  return `rhx keyrack unlock${ownerFlag}${envFlag}${keyFlag}`;
};

/**
 * .what = trigger sso login for a profile, through the one shared login op
 * .why = refreshes the sso session; the shared op picks the flow by what the box can do,
 *        renders the prompt, and waits or detaches by whether a live reader exists
 *
 * .note = each status maps to this caller's own failure policy:
 *   - detached → a ConstraintError (exit 2) whose hint is the re-run (F9)
 *   - timedout → the shared timeout error
 *   - failed → the shared login failure error
 */
const triggerSsoLogin = async (input: {
  profileName: string;
  rerun: string;
  approveAs: string | null;
}): Promise<void> => {
  console.log('   ├─ which sso login?');

  // a login that does not land ends the unlock tree: space it from the results summary, as the
  // success path does
  try {
    await awaitSsoLoginApproval(input);
  } catch (error) {
    console.log('');
    throw error;
  }
};

/**
 * .what = run the shared login op under the `which sso login?` branch, and map its status
 * .why = the body of triggerSsoLogin, apart from the head and the close of the tree
 */
const awaitSsoLoginApproval = async (input: {
  profileName: string;
  rerun: string;
  approveAs: string | null;
}): Promise<void> => {
  const { profileName } = input;

  // a login that follows a wrong-user approval names the user to approve as, so it does not repeat
  if (input.approveAs) console.log(`   │  ├─ approve as ${input.approveAs}`);

  // a refusal before any prompt (an old cli, a held slot, a spawn fault) closes the open branch
  const login = await invokeAwsSsoLogin(
    { profileName, configFile: null },
    { wait: 'when-reader', indent: '   │  ' },
  ).catch((error: unknown) => {
    console.log(`   │  └─ ${asSsoLoginRefusalLine({ error })}`);
    throw error;
  });
  if (login.status === 'approved') return;

  // no live reader: the poller waits for the human; the caller re-runs once approved
  // .note = the next steps close the tree under the op's `✋ not yet approved` line, so a reader
  //         of the tree alone (a robot relays it) has the ask and the re-run without the hint
  // .note = keyrack notifies no one: the sponsor learns of the login only when the caller asks,
  //         so the tree and the hint both say what to ask for
  // .note = each line stays short enough for a terminal; the re-run sits alone on its own line
  if (login.status === 'detached') {
    const ask = asSsoLoginSponsorAsk({ flow: login.flow });
    // a device code names its last good minute: a re-run then redeems any approval made before it
    const lastGoodWords = login.lastGoodAt
      ? asAwsSsoDeviceLastGoodWords({
          at: login.lastGoodAt,
          timeZone: getLocalTimeZone(),
        })
      : null;
    const when = lastGoodWords
      ? `then, at ${lastGoodWords}, approved or not`
      : 'then';
    console.log(`   │     ├─ ${ask}`);
    console.log(`   │     └─ ${when}`);
    console.log(`   │        └─ ${input.rerun}`);
    // the code marks this halt, so a caller re-runs only a key that waits on an approval
    // .note = the hint keeps the ask and the re-run for a reader of the entry alone (--json);
    //         the human tip points up to the tree, which already says both
    throw new ConstraintError('sso login awaits approval', {
      profileName,
      // .note = one shape for both flows: `once approved`, and the device code adds its latest minute
      hint: lastGoodWords
        ? `${ask}; once approved, or at ${lastGoodWords} at the latest, run: ${input.rerun}`
        : `${ask}; once approved, run: ${input.rerun}`,
      isHintShownAbove: true,
      code: { slug: KEYRACK_UNLOCK_AWAITS_APPROVAL },
    });
  }

  // the human never approved within the bound, or the code expired
  if (login.status === 'timedout' || isSsoTimeout(login.output))
    throw createSsoTimeoutError({
      profileName,
      exitCode: login.exitCode,
      output: login.output,
      rerun: input.rerun,
      // a device code outlives this wait: name it, so the fix asks for its approval
      userCode: login.userCode,
      lastGoodAt: login.lastGoodAt,
    });

  // any other failure
  throw createSsoLoginFailureError({
    profileName,
    exitCode: login.exitCode,
    output: login.output,
  });
};

/**
 * .what = validate the post-login session and recover from cross-username once
 * .why = the browser may auto-sign-in as a cached/wrong user; one logout+retry
 *        loop handles the common case
 *
 * .note = mode 1 = session invalid (wrong user authed, lacks profile access)
 * .note = mode 2 = session valid but username mismatch
 * .note = the wrong-user auth created a fresh token, so logout now succeeds
 * .note = recovery needs ssoStartUrl for the domain-scoped logout
 */
const confirmSsoSessionForUser = async (input: {
  profileName: string;
  expectedUsername: string;
  ssoStartUrl: string | null;
  rerun: string;
}): Promise<{ valid: true; username: string } | { valid: false }> => {
  const { profileName, expectedUsername, ssoStartUrl } = input;

  // accept immediately when the correct user already holds a valid session
  const firstResult = await validateSsoSession(profileName);
  if (firstResult.valid && firstResult.username === expectedUsername)
    return firstResult;

  // cannot recover without the domain url for a scoped logout
  if (!ssoStartUrl) return firstResult;

  // announce the wrong-user case (mode 2) before recovery
  if (firstResult.valid) {
    console.log('   ├─ ⚠ wrong user, logout sso session...');
    console.log(`   │  ├─ expected: ${expectedUsername}`);
    console.log(`   │  └─ observed: ${firstResult.username}`);
  }

  // announce the invalid-session case (mode 1) before recovery
  if (!firstResult.valid)
    console.log('   ├─ ⚠ session invalid, logout sso session...');

  // logout server-side session, then retry login and validate once more
  await logoutAwsSsoSession({ ssoStartUrl });
  console.log('   ├─ ✓ logged out, retry login...');
  console.log(`   │  └─ approve as ${expectedUsername}`);
  await triggerSsoLogin({
    profileName,
    rerun: input.rerun,
    approveAs: null,
  });
  return validateSsoSession(profileName);
};

/**
 * .what = vault adapter for aws sso profile references
 * .why = handles sso unlock/relock flow; profile names stored as exid in host manifest
 *
 * .note = no separate storage file — exid from the encrypted host manifest is the source of truth
 * .note = unlock validates sso sessions, triggers login for expired
 * .note = profile names are 'reference' protection (no secrets touch keyrack)
 */
export const vaultAdapterAwsConfig: KeyrackHostVaultAdapter<
  'readwrite',
  'aws.config'
> = {
  mechs: {
    supported: ['EPHEMERAL_VIA_AWS_SSO'],
  },

  /**
   * .what = check if sso session is valid for the given profile and user
   * .why = validates via aws sts get-caller-identity
   *
   * .note = uses exid (profile name) from the host manifest
   * .note = uses meta.awsSsoUsername to verify same user
   * .note = returns true if no exid provided (no profile = unlocked)
   * .note = returns false if meta.awsSsoUsername absent (needs re-set)
   */
  isUnlocked: async (input) => {
    const profileName = input?.exid;
    if (!profileName) return true;

    // extract expected username from meta
    const expectedUsername = input?.meta?.awsSsoUsername ?? null;

    // if meta.awsSsoUsername is absent, key needs re-set
    if (!expectedUsername) return false;

    const result = await validateSsoSession(profileName);
    if (!result.valid) return false;

    // session valid but wrong user = not unlocked for this key
    return result.username === expectedUsername;
  },

  /**
   * .what = validate sso session and trigger login if needed
   * .why = ensures the profile has a valid session for the expected user
   *
   * .flow:
   *   1. try sso login first (may reuse domain session without browser)
   *   2. validate session and check username
   *   3. if username mismatch → clear domain cache and retry
   *   4. if username matches → done
   *
   * .note = passphrase is ignored (sso uses browser auth)
   * .note = uses exid (profile name) from the host manifest
   */
  unlock: async (input: {
    identity: string | null;
    silent?: boolean;
    exid?: string | null;
    meta?: KeyrackKeyHostMetaAwsConfig | null;
    slug?: string | null;
    owner?: string | null;
    rerun?: string | null;
  }) => {
    const profileName = input.exid;
    if (!profileName) return;

    // extract expected username from meta
    const expectedUsername = input.meta?.awsSsoUsername ?? null;

    // failfast if meta.awsSsoUsername is absent — key needs re-set
    if (!expectedUsername) {
      if (!input.silent) {
        console.log('   ├─ with sso prior?');
        console.log('   │  └─ ✗ key lacks awsSsoUsername; re-set required');
      }

      // parse slug for actionable hint
      const parts = input.slug
        ? asKeyrackSlugParts({ slug: input.slug })
        : null;
      const owner = input.owner ?? '<owner>';
      const hint = parts
        ? `run: rhx keyrack set --owner ${owner} --env ${parts.env} --key ${parts.keyName} --vault aws.config`
        : `run: rhx keyrack set --owner ${owner} --env <env> --key <key> --vault aws.config`;

      throw new ConstraintError(
        'key lacks awsSsoUsername metadata; re-set the key',
        {
          profileName,
          hint,
        },
      );
    }

    const profileConfig = await getAwsSsoProfileConfig({ profileName });

    // step 1: check if session already valid and username matches
    const initialResult = await validateSsoSession(profileName);

    if (initialResult.valid && initialResult.username === expectedUsername) {
      // a login a prior run detached has done its job; drop its record
      delAwsSsoLoginInflightIfEnded({ profileName, configFile: null });

      // session valid + correct user → reuse without login
      // .note = the CLI unlocks silent (it prints its own results summary after),
      //         so this reuse tree only surfaces when a caller asks for verbose.
      if (!input.silent) {
        console.log(`🔓 keyrack unlock ${input.slug ?? profileName}`);
        console.log('   ├─ with sso prior?');
        console.log(`   │  ├─ ✓ ${initialResult.username}, access confirmed`);
        console.log('   │  └─ ✓ will reuse');
        // consistent terminal confirmation across all success paths
        console.log(`   └─ ✓ authenticated as ${initialResult.username}`);
      }
      return;
    }

    // step 2: session invalid or username mismatch → need to login
    // .note = recovery is a live interactive event (the user must re-auth in the
    //         browser), so it renders regardless of silent. otherwise the CLI —
    //         which unlocks with silent:true and prints its own summary after —
    //         would show orphaned recovery fragments with no header or closer.
    // .note = a per-key progress header owns these "logs taken to get there" and
    //         attributes them to a key — distinct from the final "🔓 keyrack unlock"
    //         results summary the CLI prints after. mirrors guided `set` output,
    //         where the mechanism prints its own header before the wizard logs.
    console.log(`🔓 keyrack unlock ${input.slug ?? profileName}`);
    console.log('   ├─ with sso prior?');
    if (!initialResult.valid) {
      console.log('   │  └─ ✗ clear, no prior session');
    } else {
      console.log(`   │  ├─ ✗ session user mismatch`);
      console.log(`   │  │  ├─ expected: ${expectedUsername}`);
      console.log(`   │  │  └─ observed: ${initialResult.username}`);
      console.log('   │  └─ ✓ cleared, re-auth triggered');
    }

    // step 3: clear domain cache if username mismatch
    if (initialResult.valid && profileConfig?.ssoStartUrl) {
      // logout to force fresh auth with correct user (may fail if token expired)
      await logoutAwsSsoSession({
        ssoStartUrl: profileConfig.ssoStartUrl,
      });
    }

    // step 4: trigger login
    // the re-run is the caller's own command when it named one, else a plain unlock of this key
    const rerun =
      input.rerun ??
      asKeyrackUnlockRerun({
        slug: input.slug ?? null,
        owner: input.owner ?? null,
      });
    await triggerSsoLogin({
      profileName,
      rerun,
      approveAs: initialResult.valid ? expectedUsername : null,
    });

    // step 5: validate after login, with one cross-username recovery retry
    // .note = covers mode 1 (session invalid after wrong-user auth) and
    //         mode 2 (session valid but username mismatch)
    const sessionResult = await confirmSsoSessionForUser({
      profileName,
      expectedUsername,
      ssoStartUrl: profileConfig?.ssoStartUrl ?? null,
      rerun,
    });

    if (!sessionResult.valid) {
      throw new ConstraintError('sso login failed; session still invalid', {
        profileName,
        hint: 'complete browser auth',
      });
    }

    if (sessionResult.username !== expectedUsername) {
      throw new ConstraintError(
        'sso login completed but username mismatch persists',
        {
          profileName,
          expected: expectedUsername,
          observed: sessionResult.username,
          hint: 're-authenticate with the correct user',
        },
      );
    }

    // confirm the authenticated identity for the user
    // .note = the "aha" payload: makes the correct user explicit after login/recovery
    // .note = always render to close the recovery tree coherently (see step 2 note)
    console.log(`   └─ ✓ authenticated as ${sessionResult.username}`);
    // blank line separates the recovery progress block from the results summary
    console.log('');

    // force STS credential refresh after SSO login
    // .note = aws sso login refreshes SSO token but not STS cache
    // .note = export-credentials forces botocore to fetch fresh STS creds
    // .note = `refresh: true` reads no cached export and drops it, so creds minted before
    //         this login are never served after it
    try {
      await genAwsProfileExport({ profile: profileName, refresh: true });
    } catch (error) {
      // if export-credentials still fails after fresh SSO login, clear the CLI cache and retry
      const message = asAwsProfileExportCliErrorText({ error });
      const isStillExpired = message.includes('expired');

      if (isStillExpired) {
        // clear stale STS cache for this profile
        const cliCacheDir = join(homedir(), '.aws', 'cli', 'cache');
        if (existsSync(cliCacheDir)) {
          const cacheFiles = readdirSync(cliCacheDir);
          for (const file of cacheFiles) {
            // cache files are named with profile hash, remove all to be safe
            unlinkSync(join(cliCacheDir, file));
          }
        }

        // retry export-credentials after cache clear
        await genAwsProfileExport({ profile: profileName, refresh: true });
      } else {
        throw error;
      }
    }
  },

  /**
   * .what = retrieve credential from aws.config vault
   * .why = profile name stored as exid; AWS SDK resolves credentials at usage time
   *
   * .note = returns profile name as secret, not credentials
   * .note = validates sso session is active (triggers browser login if expired)
   * .note = AWS SDK resolves actual credentials from profile when used
   */
  get: async (input) => {
    const source = input.exid ?? null;
    if (!source) return null;

    const mech = input.mech ?? 'EPHEMERAL_VIA_AWS_SSO';

    // .why a reach is refused on READ too, not only on `set` = the refusal in `set` is what
    //      makes a reach-held aws.config entry unreachable through the CLI TODAY. that is a
    //      property of one write path, not of this vault — a hand-edited manifest, or any
    //      future write that does not route through `vault.set`, would produce an entry this
    //      read would answer. and it would answer it with the REACHLESS sso profile, which is
    //      a live credential for a reach the caller never asked for (e18's class)
    // .note = every other vault already holds this line structurally: `os.envvar` and
    //         `github.secrets` assert on read, and `os.direct` / `os.secure` bake the reach
    //         into the storage ADDRESS, so a mismatched reach cannot retrieve the wrong entry.
    //         this vault trusted "no caller will ever do that" instead, which is the one form
    //         of the guarantee the design does not accept anywhere else
    // .note = `Absent` rather than `Addressable`, and the axis matters. a vault-address refusal
    //         would say "aws.config's address carries no reach" — which is FALSE here, since
    //         its host entry is addressed by composite address like any other. the true reason
    //         is the MECH: `EPHEMERAL_VIA_AWS_SSO` mints against an sso profile, its own
    //         reach concept, so a reach would move where the value is filed yet leave what
    //         it opens untouched (e13). this is the same refusal `set` makes, on the same axis
    assertKeyrackReachAbsent({ reach: input.reach, mech });

    // get expiration time from mech adapter
    // .note = sso session validation happens in unlock, not here
    const mechAdapter = getMechAdapter(mech);
    const { expiresAt } = await mechAdapter.deliverForGet({ source });

    // compute grade from vault + mech
    const grade = inferKeyGrade({ vault: 'aws.config', mech });

    // extract env/org from slug
    const { env, org } = asKeyrackSlugParts({ slug: input.slug });

    // return profile name as secret — AWS SDK resolves credentials from profile
    return new KeyrackKeyGrant({
      slug: input.slug,
      key: { secret: source, grade },
      source: { vault: 'aws.config', mech },
      env,
      org,
      expiresAt,
    });
  },

  /**
   * .what = derive profile name for storage in host manifest
   * .why = derives profile name from exid or guided setup
   *
   * .note = the caller (setKeyrackKeyHost) persists the exid to the encrypted host manifest
   * .note = vault handles its own input: uses exid if present, else runs guided setup
   * .note = expiresAt is ignored (sso tokens self-expire)
   */
  set: async (input, context) => {
    // get identity from context for roundtrip verification
    const identity =
      (await context?.identity?.getOne({ for: 'manifest' })) ?? null;

    // infer mech if not supplied
    const mech =
      input.mech ??
      (await inferKeyrackMechForSet({ vault: vaultAdapterAwsConfig }));

    // check mech compat (aws.config only supports aws sso mech)
    if (!vaultAdapterAwsConfig.mechs.supported.includes(mech)) {
      throw new ConstraintError(`aws.config does not support mech: ${mech}`, {
        mech,
        supported: vaultAdapterAwsConfig.mechs.supported,
        hint: 'aws.config is for aws sso only; try --vault os.secure for other mechs',
      });
    }

    // refuse a reach up front, not merely on the guided-setup branch below — that branch
    // is skipped whenever --exid is supplied, which would drop the reach in silence
    assertKeyrackReachAbsent({ reach: input.reach, mech });

    // derive profile name from exid, else from guided setup on a tty
    const profileName =
      input.exid ??
      (process.stdin.isTTY
        ? (
            await getMechAdapter(mech).acquireForSet({
              keySlug: input.slug,
              reach: input.reach,
              mech,
            })
          ).source
        : null);
    if (!profileName) {
      throw new ConstraintError(
        'aws.config set requires a profile name (--exid or guided setup)',
        {
          slug: input.slug,
          hint: 'a human runs the guided setup at a terminal; or pass --exid <profile> to name an extant profile',
        },
      );
    }

    // validate the profile exists in aws config (fail-fast on typos for --exid case)
    // .note = --exid case checks profile exists in config file
    // .note = guided setup skips validation here — roundtrip verification below proves it works
    if (input.exid) {
      const profileExists = checkProfileExists(profileName);
      if (!profileExists) {
        throw new ConstraintError(
          `aws profile '${profileName}' not found in ~/.aws/config`,
          { slug: input.slug, profileName, hint: 'check the profile name' },
        );
      }
    }

    // capture awsSsoUsername from ARN BEFORE roundtrip verification
    // .why = unlock requires meta.awsSsoUsername; we pass it immediately
    // .note = info level: here invalid → ConstraintError, a real failure
    const stsResult = await validateSsoSession(profileName, {
      onInvalidLevel: 'info',
    });
    if (!stsResult.valid) {
      // the hint runs on this box, so it asks for the flow this box can do (F1)
      const argv = asAwsSsoLoginByHandArgv({
        profileName,
        flow: isBrowserOpenable() ? 'browser' : 'device-code',
      });
      throw new ConstraintError('sso session not valid; run aws sso login', {
        profileName,
        // the login alone records no key, so the hint names the re-run of this same set too
        hint: `run: aws ${argv.join(' ')}, then re-run this same keyrack set`,
      });
    }
    const meta = { awsSsoUsername: stsResult.username };

    // roundtrip verification
    // .note = proves unlock + get + relock work
    const isGuidedSetup = !input.exid;
    if (isGuidedSetup) {
      console.log('   │');
      console.log("   └─ perfect, now let's verify...");
    }

    // 1. unlock — prove sso session is valid
    await vaultAdapterAwsConfig.unlock({
      identity,
      exid: profileName,
      silent: true,
      meta,
    });
    if (isGuidedSetup) console.log('      ├─ ✓ unlock');

    // 2. get — prove stored profile name matches
    const grantRead = await vaultAdapterAwsConfig.get({
      slug: input.slug,
      exid: profileName,
    });
    if (!grantRead || grantRead.key.secret !== profileName) {
      throw new MalfunctionError(
        'roundtrip failed: get returned different profile',
        {
          slug: input.slug,
          expected: profileName,
          actual: grantRead?.key.secret ?? null,
        },
      );
    }
    if (isGuidedSetup) console.log('      ├─ ✓ get');

    // 3. relock — clear session, leave vault locked after setup
    await vaultAdapterAwsConfig.relock?.({
      slug: input.slug,
      exid: profileName,
    });
    if (isGuidedSetup) console.log('      └─ ✓ relock');

    // return mech, derived exid, and meta so caller can persist to the host manifest
    return {
      mech,
      exid: profileName,
      meta: { awsSsoUsername: stsResult.username },
    };
  },

  /**
   * .what = no-op for aws.config
   * .why = profile names live in the encrypted host manifest, not a separate store
   */
  del: async () => {
    // no-op — host manifest handles deletion
  },

  /**
   * .what = clear aws sso cached credentials for a profile
   * .why = enables true relock; clears sso token, cli credential caches, and keyrack's export cache
   *
   * .note = uses exid (profile name) from the host manifest
   * .note = uses targeted cache deletion to preserve other domains
   */
  relock: async (input) => {
    const profileName = input.exid;
    if (!profileName) return;

    // drop keyrack's cached exports of this profile first, so no creds rest on disk after relock
    // .note = before the sso lookup, so a profile with no sso config still leaves no export
    delAwsProfileExport({ profile: profileName });

    // get the sso start url for this profile
    const profileConfig = await getAwsSsoProfileConfig({ profileName });
    if (!profileConfig?.ssoStartUrl) return;

    // logout server-side session + clear disk cache for this domain only
    await logoutAwsSsoSession({ ssoStartUrl: profileConfig.ssoStartUrl });
  },
};
