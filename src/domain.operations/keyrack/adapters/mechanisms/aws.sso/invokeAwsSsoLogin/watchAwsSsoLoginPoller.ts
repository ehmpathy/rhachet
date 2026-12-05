import { type IsoTimeStamp, sleep } from 'iso-time';

import { asAwsSsoLoginDetachCause } from './asAwsSsoLoginDetachCause';
import { asAwsSsoLoginPrompt } from './asAwsSsoLoginPrompt';
import { AWS_SSO_LOGIN_POLL_MS } from './awsSsoLoginBounds';
import { emitAwsSsoLoginPrompt } from './emitAwsSsoLoginPrompt';
import { emitAwsSsoLoginRawLines } from './emitAwsSsoLoginRawLines';
import { getOneAwsSsoLoginLog } from './getOneAwsSsoLoginLog';
import { isAwsSsoLoginBoundPassed } from './isAwsSsoLoginBoundPassed';
import { isAwsSsoLoginPromptSettled } from './isAwsSsoLoginPromptSettled';
import { isAwsSsoLoginRawDue } from './isAwsSsoLoginRawDue';

/** how long to wait for the autofill url after the plain url + code arrive (#500, defect 3) */
const SETTLE_MS = 500;

/** how long after the cli first speaks before its raw words pass through (case=4) */
const RAW_GRACE_MS = 4_000;

/** how long a no-reader caller keeps watch once the prompt is out, so a cli that ends at once reports in this run */
const DETACH_GRACE_MS = 1_000;

/** how long a silent cli may run before a no-reader caller detaches anyway */
const DETACH_SILENCE_MS = 15_000;

/**
 * .what = watch a poller's log, render its prompt to the human, and stop at the first end
 * .why = the one watch every caller shares: it renders once the prompt is whole, passes
 *        unknown words through, and ends when the cli ends, when a robot should detach, or
 *        when a live reader's bound passes
 *
 * .note = it never stops the poller; on `bounded` the caller decides whether the poller is
 *         its own to stop
 */
export const watchAwsSsoLoginPoller = async (input: {
  logPath: string;
  startedAt: IsoTimeStamp;
  isEnded: () => boolean;
  isLiveReader: boolean;
  timeoutMs: number;
  indent: string;
}): Promise<{
  end: 'ended' | 'detached' | 'bounded';
  output: string;
  rendered: 'prompt' | 'raw' | null;
  printedLength: number;
}> => {
  // .note = deliberate mutation: the watch accumulates state across poll ticks
  // .note = every duration here is in-process, so it reads the monotonic clock; a wall-clock step
  //         (an ntp fix) would otherwise stall or cut the settle, silence, and bound windows
  const watchedSinceMs = performance.now();
  let rendered: 'prompt' | 'raw' | null = null;
  let printedLength = 0;
  let firstOutputAtMs: number | null = null;
  let promptSeenAtMs: number | null = null;
  let promptOutAtMs: number | null = null;

  // .note = deliberate loop: a poll over a file another process writes
  for (;;) {
    const nowMs = performance.now();
    const output = getOneAwsSsoLoginLog({ logPath: input.logPath });
    if (output.length > 0 && firstOutputAtMs === null) firstOutputAtMs = nowMs;
    const isEnded = input.isEnded();

    // render once the prompt is whole, or pass the raw words through once due
    if (rendered === null) {
      const prompt = asAwsSsoLoginPrompt({ output });
      if (prompt && promptSeenAtMs === null) promptSeenAtMs = nowMs;
      const isSettled = isAwsSsoLoginPromptSettled({
        prompt,
        isEnded,
        promptSeenAtMs,
        nowMs,
        settleMs: SETTLE_MS,
      });
      if (isSettled && emitAwsSsoLoginPrompt({ ...input, output }))
        rendered = 'prompt';
      const isRawDue = isAwsSsoLoginRawDue({
        prompt,
        firstOutputAtMs,
        nowMs,
        graceMs: RAW_GRACE_MS,
      });
      if (isRawDue) {
        // say why the words below are the cli's own, once, before the first of them
        console.log(
          `${input.indent}├─ 🟡 could not read the aws cli prompt; its raw words follow`,
        );
        rendered = 'raw';
      }
    }
    if (rendered !== null && promptOutAtMs === null) promptOutAtMs = nowMs;
    if (rendered === 'raw')
      printedLength = emitAwsSsoLoginRawLines({
        output,
        printedLength,
        flush: isEnded,
        indent: input.indent,
      });

    // the poller ended
    if (isEnded) return { end: 'ended', output, rendered, printedLength };

    // no live reader: hand off what the human needs, then step aside
    const detachCause = asAwsSsoLoginDetachCause({
      isLiveReader: input.isLiveReader,
      promptOutAtMs,
      firstOutputAtMs,
      watchedSinceMs,
      nowMs,
      graceMs: DETACH_GRACE_MS,
      silenceMs: DETACH_SILENCE_MS,
    });
    if (detachCause) {
      console.log(
        detachCause === 'prompt'
          ? `${input.indent}└─ ✋ not yet approved — no live reader, so keyrack will not block`
          : `${input.indent}└─ ✋ the aws cli printed no code yet — it runs on; a re-run renders its code`,
      );
      return { end: 'detached', output, rendered, printedLength };
    }

    // a live reader: the wait is bounded
    const isBounded = isAwsSsoLoginBoundPassed({
      isLiveReader: input.isLiveReader,
      watchedSinceMs,
      nowMs,
      timeoutMs: input.timeoutMs,
    });
    if (isBounded) return { end: 'bounded', output, rendered, printedLength };

    await sleep(AWS_SSO_LOGIN_POLL_MS);
  }
};
