import { ConstraintError } from 'helpful-errors';
import type { IsoTimeStamp } from 'iso-time';

import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { asAwsSsoLoginPollerFaultError } from './invokeAwsSsoLogin/asAwsSsoLoginPollerFaultError';
import { assertAwsCliOnPath } from './invokeAwsSsoLogin/assertAwsCliOnPath';
import { AWS_SSO_LOGIN_TIMEOUT_MS } from './invokeAwsSsoLogin/awsSsoLoginBounds';
import { emitAwsSsoLoginPromptIfNotShown } from './invokeAwsSsoLogin/emitAwsSsoLoginPromptIfNotShown';
import { emitAwsSsoLoginRawLines } from './invokeAwsSsoLogin/emitAwsSsoLoginRawLines';
import { genAwsSsoLoginWatched } from './invokeAwsSsoLogin/genAwsSsoLoginWatched';
import { getOneAwsSsoLoginLog } from './invokeAwsSsoLogin/getOneAwsSsoLoginLog';
import { getOneAwsSsoLoginSlot } from './invokeAwsSsoLogin/getOneAwsSsoLoginSlot';
import { invokeAwsSsoDeviceLogin } from './invokeAwsSsoLogin/invokeAwsSsoDeviceLogin';
import { isAwsCliDeviceCodeFlagUnknown } from './invokeAwsSsoLogin/isAwsCliDeviceCodeFlagUnknown';
import { isAwsSsoLoginApproved } from './invokeAwsSsoLogin/isAwsSsoLoginApproved';
import { isAwsSsoLoginWatchedEnded } from './invokeAwsSsoLogin/isAwsSsoLoginWatchedEnded';
import { isBrowserOpenable } from './invokeAwsSsoLogin/isBrowserOpenable';
import { isPidAlive } from './invokeAwsSsoLogin/isPidAlive';
import { watchAwsSsoLoginPoller } from './invokeAwsSsoLogin/watchAwsSsoLoginPoller';
import { isSsoTimeout } from './withSsoTimeout';

/**
 * .what = run `aws sso login` for one profile, and hand its prompt to a human
 * .why = the one place in keyrack that logs in via aws sso, so every path — unlock, get
 *        --unlock, guided set — gets the same flow, the same prompt, and the same wait
 *
 * .note = the flow follows what this box can do (F1): device code where no browser can open,
 *         the cli's default browser flow (pkce) elsewhere
 * .note = a live reader waits, bounded (F4). with no live reader (a robot's tool, a pipe, a
 *         `$(...)`), the prompt renders and the poller is left alive: the call returns
 *         `detached`, and a re-run of the same command completes once the human approves (F9)
 * .note = `wait: 'always'` is for a caller that has proven a human present by other means —
 *         the guided set wizard, whose own stdin prompts a robot cannot answer
 * .note = each caller keeps its own failure policy; this returns the status and full output
 */
export const invokeAwsSsoLogin = async (
  input: { profileName: string; configFile: string | null },
  options?: {
    timeoutMs?: number;
    wait?: 'when-reader' | 'always';
    indent?: string;
  },
): Promise<{
  status: 'approved' | 'detached' | 'timedout' | 'failed';
  flow: 'browser' | 'device-code';
  exitCode: number | null;
  output: string;
  lastGoodAt: IsoTimeStamp | null;
}> => {
  const indent = options?.indent ?? '   │  ';
  const timeoutMs = options?.timeoutMs ?? AWS_SSO_LOGIN_TIMEOUT_MS;
  const isLiveReader =
    options?.wait === 'always' || process.stdout.isTTY === true;

  // fail fast when the aws cli is absent, before any wait
  assertAwsCliOnPath({ profileName: input.profileName });

  // find the login in flight for this sso session, or start one
  const slot = getOneAwsSsoLoginSlot(input);
  const paths = daoAwsSsoLoginInflight.getOnePaths(slot);
  // pick the flow by what this box can do (F1), once: the spawn and any fault message agree
  const flow = isBrowserOpenable() ? 'browser' : 'device-code';

  // device code: keyrack asks aws itself, so no process waits for the approval (#979)
  if (flow === 'device-code') {
    const device = await invokeAwsSsoDeviceLogin({
      profileName: input.profileName,
      slot,
      isLiveReader,
      timeoutMs,
      indent,
    });
    return {
      status: device.status,
      flow,
      exitCode: device.status === 'approved' ? 0 : null,
      output: '',
      lastGoodAt: device.lastGoodAt,
    };
  }

  // browser: its callback needs a listener on this box, so the aws cli poller stays
  const login = await genAwsSsoLoginWatched({ ...input, slot, flow, indent });
  const loginRecord = { pid: login.pid, startedAt: login.startedAt };
  const isSpawnedHere = login.child !== null;
  // .note = deliberate mutation: the child's exit event fills this in, and the watch reads it
  const exit: { code: number | null; seen: boolean; fault: Error | null } = {
    code: null,
    seen: false,
    fault: null,
  };
  login.child?.on('exit', (code) => {
    exit.code = code;
    exit.seen = true;
  });

  // a fault after the spawn (a failed signal, an abort) ends the watch, then surfaces classed
  login.child?.on('error', (error) => {
    exit.fault = error;
    exit.seen = true;
  });

  // watch the poller until it ends, a robot detaches, or a live reader's bound passes
  const watched = await watchAwsSsoLoginPoller({
    logPath: paths.log,
    startedAt: login.startedAt,
    isEnded: () =>
      isAwsSsoLoginWatchedEnded({
        isSpawnedHere,
        exitSeen: exit.seen,
        isPollerAlive: isPidAlive({ pid: login.pid }),
      }),
    isLiveReader,
    timeoutMs,
    indent,
  });

  // no live reader: the poller stays alive to receive the token once the human approves
  if (watched.end === 'detached') {
    login.child?.unref();
    return {
      status: 'detached',
      flow,
      exitCode: null,
      output: watched.output,
      lastGoodAt: null,
    };
  }

  // a live reader's bound passed
  // .note = only a poller this call started is ours to stop; a peer's poller serves the
  //         peer's reader too, so it runs on and keeps its record
  if (watched.end === 'bounded') {
    if (login.child) {
      try {
        process.kill(login.pid, 'SIGTERM');
      } catch (error) {
        // ESRCH = it ended on its own, between the last tick and this kill
        if (asErrnoCode({ error }) !== 'ESRCH') throw error;
      }
      daoAwsSsoLoginInflight.del({ ...slot, expect: loginRecord });
    }
    return {
      status: 'timedout',
      flow,
      exitCode: null,
      output: watched.output,
      lastGoodAt: null,
    };
  }

  // the poller ended: read its last words
  const output = getOneAwsSsoLoginLog({ logPath: paths.log });
  daoAwsSsoLoginInflight.del({ ...slot, expect: loginRecord });

  // the poller faulted after it spawned: a defect of the box or the cli, never an approval
  if (exit.fault)
    throw asAwsSsoLoginPollerFaultError({
      profileName: input.profileName,
      flow,
      fault: exit.fault,
      output,
    });

  // an aws cli older than the device-code flag rejects it at once
  if (isAwsCliDeviceCodeFlagUnknown({ output }))
    throw new ConstraintError('aws cli too old for device-code login', {
      profileName: input.profileName,
      output,
      hint: 'upgrade to v2.22+: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html',
    });

  // a prompt the watch never caught still prints
  const isPromptShown = emitAwsSsoLoginPromptIfNotShown({
    isShownAlready: watched.rendered !== null,
    output,
    startedAt: login.startedAt,
    timeoutMs,
    indent,
  });
  const isApproved = isAwsSsoLoginApproved({
    isSpawnedHere,
    exitCode: exit.code,
    output,
  });

  // a failure whose words the scrape never knew still reaches the human
  if (!isPromptShown && !isApproved)
    emitAwsSsoLoginRawLines({ output, printedLength: 0, flush: true, indent });

  // report how it ended
  if (isApproved) {
    console.log(`${indent}└─ ✓ approved`);
    return {
      status: 'approved',
      flow,
      exitCode: exit.code ?? 0,
      output,
      lastGoodAt: null,
    };
  }
  if (isSsoTimeout(output))
    return {
      status: 'timedout',
      flow,
      exitCode: exit.code,
      output,
      lastGoodAt: null,
    };
  return {
    status: 'failed',
    flow,
    exitCode: exit.code,
    output,
    lastGoodAt: null,
  };
};
