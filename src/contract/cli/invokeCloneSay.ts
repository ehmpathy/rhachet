import type { Command } from 'commander';

import { asCloneBrainPinRefusal } from '@src/domain.operations/clone/brain/asCloneBrainPinRefusal';
import { getOneCloneBrainPinAgainstMessage } from '@src/domain.operations/clone/brain/getOneCloneBrainPinAgainstMessage';
import { CLONE_SUBMIT_VERIFY_TIMEOUT_MS } from '@src/domain.operations/clone/constants';
import { BOOT_CACHE_LEAD_UNANSWERED_MS } from '@src/domain.operations/clone/fleet/asBootCacheLeadDecision';
import { getCloneLiveSocketPath } from '@src/domain.operations/clone/getCloneLiveSocketPath';
import { getOneCloneByAddress } from '@src/domain.operations/clone/getOneCloneByAddress';
import { asCloneSayAwaitTarget } from '@src/domain.operations/clone/socket/asCloneSayAwaitTarget';
import { getHomeHash } from '@src/infra/host/getHomeHash';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { asCliOutputMode } from './asCliOutputMode';
import { asCloneSayWaitLineSink } from './asCloneSayWaitLineSink';
import { execCloneSay } from './execCloneSay';
import { getCliInvocationArgs } from './getCliInvocationArgs';
import { renderCliOutput } from './renderCliOutput';
import { withCliOutputErrors } from './withCliOutputErrors';

/**
 * .what = read the whole stdin as one utf8 string
 * .why = `--what @stdin` lets a payload-heavy or multi-line message arrive on a
 *   pipe, the same clean cli path `git.commit.set -m @stdin` uses
 * .note = WET twin of invokeEnroll's readStdin — that one trims (a motive), this
 *   one preserves the message verbatim (whitespace at the tail can be meaningful).
 *   rule-of-three tripwire: a THIRD invoker that reads @stdin earns a shared
 *   readStdinString({ trim }) transformer; until then the two-site WET is deliberate
 */
const readStdin = async (): Promise<string> => {
  // .note = deliberate mutation — a bounded accumulator local to this read; the
  //   array never escapes readStdin, so no external reader observes the mutation
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
};

/**
 * .what = register `rhx clone say @:<slug|serial> --what <message>` on the clone
 *   group
 * .why =
 *   - this is the dispatch primitive: a cron/comms handler drives a live clone
 *     with no keyboard (usecase.6). the address reaches the SAME clone by slug or
 *     serial (matrix 4 symmetry)
 *   - a dead/unknown address fails LOUD with the fix — never a silent drop
 *     (rule.forbid.failhide) — so a caller always knows a dispatch did not land
 *   - a `/model …` aimed at a clone whose brain is pinned is refused before a byte
 *     reaches its pty: every brain swap a caller, hook, or peer clone sends arrives here
 *
 * .note = `--what @stdin` reads the message off a pipe; an interactive tty with
 *   `@stdin` gets a hint so a human is not left wondering why it waits
 */
export const invokeCloneSay = ({ clone }: { clone: Command }): void => {
  clone
    .command('say <address>')
    .description('dispatch a message into a live clone (by @:<slug|serial>)')
    .requiredOption('--what <message>', 'the message to dispatch (or @stdin)')
    .option('--output <mode>', 'output mode: tree (default) or json', 'tree')
    .option(
      '--force',
      "override a dirty input box — DESTRUCTIVE: the write inserts at the cursor and the submit commits the WHOLE box, so the human's uncommitted text rides along as one fused turn. only a dirty region is forceable (never a modal, never an unrecognized screen), and only genuinely TYPED text reads dirty — a brain-drawn ghost suggestion reads clear, so it never needs this flag",
    )
    .option(
      '--await <target>',
      `wait until the message reaches enqueue (default; a release satisfies it too, since release is downstream) or release — bounded by a ${CLONE_SUBMIT_VERIFY_TIMEOUT_MS / 1000}s poll, after which it reports the last state observed (never a hang). a fresh clone's FIRST say may first wait, up to ${BOOT_CACHE_LEAD_UNANSWERED_MS / 1000}s, while a peer of the same boot sends its first request, so the boot is written to cache once; stderr names the wait (under --output json, the clone's trace log names it instead)`,
      'enqueue',
    )
    .option(
      '--debug',
      'capture the whole decision record — the baseline, every poll cycle, and the exact screen rows the classifier read — even when the say SUCCEEDS (a failure always captures)',
    )
    .action(
      async (
        address: string,
        opts: {
          what: string;
          output?: string;
          force?: boolean;
          await?: string;
          debug?: boolean;
        },
      ) => {
        await withCliOutputErrors({
          args: getCliInvocationArgs({ command: clone }),
          outputRaw: opts.output,
          run: async () => {
            const mode = asCliOutputMode({ raw: opts.output });
            const repoPath = getOneRepoPath({ from: process.cwd() });

            // `--force` overrides a dirty input box at the server's dequeue pre-check —
            // and ONLY that refusal (computeCloneDispatchPrecheck orders the two focus
            // refusals first, so a modal has no force path at all)
            //
            // .note = the fusion the help text warns of holds by construction: the write inserts
            //   at the cursor and the submit `\r` commits the whole input box, so any uncommitted
            //   text in it rides along as one turn.
            //   only TYPED (bright) text reaches this path — a brain-drawn ghost suggestion is
            //   drawn dim, so it reads `clear` (genCloneScreenFeed.asBrightOnlyRow) and the write
            //   proceeds unforced
            const force = opts.force === true;

            // `--await` is the caller's target state: `enqueue` (default — the message is
            // at least held above the input line) or `release` (the brain took the turn).
            // a self-say clamps it to `enqueue` inside execCloneSay
            const targetAsked = asCloneSayAwaitTarget({
              raw: opts.await ?? 'enqueue',
            });

            // read the message: literal, or the whole of stdin
            if (opts.what === '@stdin' && process.stdin.isTTY)
              console.error(
                'ℹ awaiting the message on stdin — pipe it in, or pass --what <message>',
              );
            const message =
              opts.what === '@stdin' ? await readStdin() : opts.what;

            // a multi-line message IS supported: asCloneDispatchFrame wraps it in the
            // bracketed-paste markers, so its interior newlines land in the input box as
            // real lines and the whole block commits as ONE turn instead of a truncated
            // first line. the delivery self-verify still proves the WHOLE message left
            // the input buffer, so a brain that does not honor the paste protocol fails
            // LOUD, never a silent truncation

            // find the clone this address names — unknown = fail loud, never a no-op
            const cloneFound = getOneCloneByAddress({ repoPath, address });

            // a non-live clone cannot take a dispatch — fail loud, name the fix. this
            // precedes the pin guard: for a dead seat, "dead" is the fact to act on first
            const socketPath = await getCloneLiveSocketPath({
              clone: cloneFound,
              currentHostHash: getHomeHash(),
            });

            // a pinned brain refuses every `/model`, whoever sends it — a shell, a hook,
            // a peer clone, or the clone itself. the guard reads the TARGET's pin, never the caller
            const pin = getOneCloneBrainPinAgainstMessage({
              clone: cloneFound,
              message,
            });
            if (pin !== null)
              throw asCloneBrainPinRefusal({
                clone: cloneFound,
                pin,
                message,
                via: { verb: 'say' },
              });

            // dispatch, observe, decide — a failure verdict throws with its own exit code
            const { report, record } = await execCloneSay({
              repoPath,
              clone: cloneFound,
              socketPath,
              message,
              force,
              targetAsked,
              debug: opts.debug === true,
              callerSerial: process.env[CLONE_ENV_KEYS.serial] ?? null,
              logWaitLine: asCloneSayWaitLineSink({ repoPath, mode }),
            });

            // status feedback (rule.require.status-feedback): the clone talk header
            // (rule.prefer.emoji-language) — `😶` the clone face, `🎙️` the say artifact.
            // `said to <addr>` (released) is byte-for-byte the extant success line (V13);
            // `enqueued for <addr>` is the distinct held-above-the-line verdict
            console.log(
              renderCliOutput({ mode, tree: report.tree, data: record }),
            );
          },
        });
      },
    );
};
