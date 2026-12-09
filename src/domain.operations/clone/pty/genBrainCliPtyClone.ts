import type { IPty } from 'node-pty';

import { getOneCloneExchangeIntakeScope } from '@src/domain.operations/clone/exchange/intake/getOneCloneExchangeIntakeScope';
import { setCloneExchangeIntakeSayText } from '@src/domain.operations/clone/exchange/intake/setCloneExchangeIntakeSayText';
import { asBrainCliSpawnEnv } from '@src/domain.operations/enroll/asBrainCliSpawnEnv';
import { asCloneSpawnPlaceEnv } from '@src/domain.operations/spawn/asCloneSpawnPlaceEnv';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { asCloneAddressHuman } from '../asCloneAddressHuman';
import { getOneCloneTraceSinkForDaemonAtCwd } from '../getOneCloneTraceSinkForDaemonAtCwd';
import type { CloneScreenRead } from '../screen/genCloneScreenFeed';
import { genCloneScreenFeed } from '../screen/genCloneScreenFeed';
import type { EmulatorModule } from '../screen/getEmulatorModuleOrNull';
import { genCloneSocketServer } from '../socket/genCloneSocketServer';
import { asPtyGeometry } from './asPtyGeometry';
import type { PtyModule } from './getPtyModuleOrNull';

/**
 * .what = the host-side io a pty clone streams through — the human's terminal,
 *   abstracted so a test drives it without a real tty
 * .why =
 *   - genBrainCliPtyClone hijacks the human's stdin/stdout + process signals to
 *     mirror the brain invisibly. injected as a host, those global effects become
 *     a seam a test observes (a capture sink) instead of the real process
 *   - each subscribe returns its own unsubscribe, so the clone tears every wire
 *     down on exit and never leaks a listener across runs
 */
export interface PtyCloneHost {
  /**
   * .what = mirror one chunk of the child's output to the human
   */
  writeOut: (data: string) => void;

  /**
   * .what = let the mirror queue behind a slow terminal rather than block the loop; returns a
   *   release that drains the queue within a bound, then restores the terminal's mode
   * .why = a sync write to a terminal whose reader is still holds the whole daemon. the clone
   *   acquires this once it is live and awaits the release before its exit is reported, so the
   *   last frames reach the pane and the mode never outlives the clone
   */
  enterAsyncMirror: () => () => Promise<void>;

  /**
   * .what = forward the human's keystrokes into the child; returns an unsubscribe
   */
  onInput: (fn: (data: string) => void) => () => void;

  /**
   * .what = the host terminal size, for the initial pty geometry + each resize
   */
  size: () => { cols: number; rows: number };

  /**
   * .what = re-flow on a host resize; returns an unsubscribe
   */
  onResize: (fn: () => void) => () => void;

  /**
   * .what = forward an interrupt/terminate to the child; returns an unsubscribe
   */
  onSignal: (fn: (signal: NodeJS.Signals) => void) => () => void;

  /**
   * .what = put the host tty in raw mode for the clone's life; returns a restore
   */
  enterRawMode: () => () => void;
}

/**
 * .what = spawn a brain-cli through a managed pty — mirror it to the human
 *   invisibly, stand up its dispatch socket, and own its whole child lifecycle
 * .why =
 *   - this IS the "stream through invisibly" seam: the human sees the brain in
 *     their terminal exactly as a direct spawn, but the pty in the middle lets a
 *     socket carry `say` into the child and lets `get` read its transcript. the
 *     one artifact that makes an enrolled clone reachable by a machine
 *   - the socket is stood up BEFORE the handle returns, so a caller that reaches
 *     the clone right after spawn never races the bind
 *   - the child's env carries its own serial + socket path (CLONE_ENV_KEYS), so a
 *     process spawned AS this clone can name itself (`clone whoami`) and reach its
 *     own socket — the self-management primitive
 *
 * .note = every host wire (input, resize, signal, raw-mode) is torn down on exit,
 *   the socket server is closed, and the socket file is unlinked — so a dead clone
 *   leaves no live listener and no orphan socket. `waitForExit` settles with the
 *   child's exit code (exit-code parity), so the caller can forward it
 * 🚨 .note = a pty-DEVICE allocation failure at spawn PROPAGATES, and is never
 *   degraded to a plain spawn — not here, and not in the caller either. by the time
 *   this runs, `genCloneOndisk` has already refused the whole enroll for a socket it
 *   could not honor (its `computeCloneSocketOmissionReason` gate), so a downgrade at this
 *   depth would hand back exactly the talk-less clone that gate exists to refuse —
 *   the same degrade, one branch later, with no report to say so
 *
 *   what the caller DOES own is legibility: `withCliOutputErrors` rethrows a
 *   non-HelpfulError unchanged, so an unwrapped node-pty throw would reach a human as
 *   a bare stack with no fix named. `genCloneOndisk` reaps the staged dir and
 *   re-reports the same cause with `--no-socket` named
 *   (`rule.require.errors-name-the-fix`)
 *
 * 🚨 .note = that re-report is ALLOWLISTED to a host-refused DEVICE
 *   (`isPtyDeviceRefusedError`), and it is never the only allowlist. this operation also
 *   stands up the socket and wires the host, and a throw from either of those is OURS — so
 *   it is reported as OURS, never dressed as a host condition the caller must work around
 *   (`rule.forbid.failhide`). the bind half has its own classifier
 *   (`isCloneSocketBindFaultError` → `asCloneSocketBindFaultError`, a malfunction); the
 *   host wires have none yet, and reach a human with their own stack intact
 */
export const genBrainCliPtyClone = async (
  input: {
    command: string;
    args: string[];
    cwd: string;
    serial: string;
    socketPath: string;
    /** how deep in the spawn chain this clone sits (`asCloneSpawnDepth`) */
    depth: number;
    /** whether this clone is a leaf, which may spawn no one (`isCloneSpawnChildLeaf`) */
    leaf: boolean;
    brainDir: string;
  },
  context: {
    pty: PtyModule;
    host: PtyCloneHost;
    emulator: EmulatorModule | null;
    /**
     * .what = the daemon's trace sink — the durable trace log in prod (the default), a capture
     *   in a clamp
     */
    trace?: (line: string) => void;
  },
): Promise<{
  socketPath: string;
  pid: number;
  read: () => CloneScreenRead;
  waitForExit: Promise<number>;
  dispose: () => Promise<void>;
}> => {
  // the child inherits the human's env plus its own self-identity vars, and reads
  // its actor's brain dir
  const env = asBrainCliSpawnEnv({
    env: {
      // its place in the spawn chain: its depth, and its leaf mark when a leaf, so its
      //   OWN enroll and repl brain are refused when it is a leaf (#577)
      ...asCloneSpawnPlaceEnv({
        env: process.env,
        depth: input.depth,
        leaf: input.leaf,
      }),
      [CLONE_ENV_KEYS.serial]: input.serial,
      [CLONE_ENV_KEYS.socket]: input.socketPath,
    },
    brainDir: input.brainDir,
    args: input.args,
  });

  // a stale socket from a prior crash must go before the server binds this path
  delFileSync({ path: input.socketPath });

  // spawn the brain through the pty at the host's current geometry, CLAMPED to a readable
  // floor. the host is a seam, so the clamp lives here too rather than only in the prod
  // factory — a degenerate geometry from ANY host makes this clone permanently deaf to `say`
  // (xterm floors at 2x1, which renders no input box, so every probe reads
  // `focus-unrecognized`). measured 2026-09-16 — see `asPtyGeometry`
  const { cols, rows } = asPtyGeometry(context.host.size());
  const child: IPty = context.pty.spawn(input.command, input.args, {
    name: 'xterm-color',
    cols,
    rows,
    cwd: input.cwd,
    env,
  });

  // ONE trace sink for this daemon — the durable trace log, never the host's stdio. the host's
  // stderr IS the human's pane on an attended clone, so a trace there would paint over the
  // brain-cli's screen. one instance, so the screen feed, the socket server, and its write queue
  // share one record of any gap in the log. the stamp names this clone by the address
  // `rhx clone get` takes
  const trace =
    context.trace ??
    getOneCloneTraceSinkForDaemonAtCwd({
      clone: asCloneAddressHuman({ slug: null, serial: input.serial }),
    });

  // a screen feed emulates the child's pty stream into a rendered grid, so a probe reads
  // what SITS on screen rather than what bytes were emitted (define.pty-stream-vs-screen).
  // built at the pty's geometry (V14). null when the emulator dep is absent — a capability
  // gap the read path degrades on, never a fault
  const screenFeed = context.emulator
    ? genCloneScreenFeed({ cols, rows }, { emulator: context.emulator, trace })
    : null;

  // the read the socket's `get` serves. always present (V18): the feed's read, or an honest
  // feed-not-live when no emulator, so a probe never reads a false `absent` off a blank grid (V7)
  const read: () => CloneScreenRead = screenFeed
    ? screenFeed.read
    : () => ({ live: false, reason: 'feed-not-live' });

  // the dequeue gate awaits this before it reads, so its classification reflects every byte
  // the child has emitted rather than whatever the async parse had reached. a no-op when no
  // emulator is live — there is no grid to drain, and the read already degrades to
  // `feed-not-live`, so the gate withholds on capability rather than on a stale read
  const settle: () => Promise<void> = screenFeed
    ? screenFeed.settle
    : async () => {};

  // tap the child's output into the feed BEFORE the socket accepts (V6), so a probe never
  // reads an unfed screen. registered ahead of the human's mirror on node-pty's emitter, and
  // fault-isolated inside the feed (V16), so a malformed-ansi throw never suppresses the mirror
  const screenTap = screenFeed
    ? child.onData((data) => screenFeed.feed(data))
    : null;

  // the brain-cli's liveness — the ONE fact the socket's dispatch-gate consults.
  // set false the instant the child exits, so a `say` that lands as the exit
  // fires is NACK'd, never written to a defunct pty
  // (define.invariant.clone-socket-brain-cli-only)
  // .note = deliberate mutation — a single lifecycle latch for this child; it flips
  //   once (alive→dead) in the exit handler and never escapes this closure
  let brainCliAlive = true;

  // the intake dir the say ledger lives in, looked up at the first delivered say, so a say is a
  // constant-time append and never a registry scan
  // .note = deliberate mutation — set once, at the first say, and never reset
  let intakeDirOfSays: string | null = null;

  // stand up the dispatch socket — a `say` writes framed bytes to the child, but
  // ONLY while the brain-cli is the live peer (the liveness gate below)
  const socketServer = genCloneSocketServer(
    {
      socketPath: input.socketPath,
      write: (bytes) => child.write(bytes),
      isBrainCliAlive: () => brainCliAlive,
      read,
      settle,
    },
    {
      trace,
      // record each delivered say, so the intake capture drops it as no human's turn
      onSaid: (text) => {
        // the intake dir of this clone is fixed for its life: look it up at the first say, keep it after
        intakeDirOfSays ??= getOneCloneExchangeIntakeScope({
          repoPath: getOneRepoPath({ from: input.cwd }),
          address: null,
          serial: input.serial,
        }).intakeDir;
        setCloneExchangeIntakeSayText({ intakeDir: intakeDirOfSays, text });
      },
    },
  );
  // 🚨 `ready` settles on the bind's success OR its fault — the race lives inside
  //   `genCloneSocketServer`, never here. `net.Server` reports a bind fault (EADDRINUSE,
  //   EACCES, ENAMETOOLONG, an absent parent dir) asynchronously, and node kills the
  //   process on an unhandled `'error'` event. that death carries a raw stack and reaches
  //   a human ahead of every classifier this repo owns (`asCloneSocketOmissionReasonError`,
  //   `asCliErrorFrame`), for a fault `genCloneSpawn`'s own allowlist already says is OURS
  //
  // ⚠️ the child is ALREADY spawned by this line, so the fault path KILLS it. to
  //   rethrow without the kill would leave a brain-cli alive behind a terminal whose
  //   enroll had failed — invisible, and it holds the host's pty
  //
  // ⚠️ `kill`, never `reap` — `reap` is a forbidden synonym of `prune`, and `prune` is
  //   the wrong concept here twice over: it removes what has gone STALE, from a SET. this
  //   child is alive and healthy, and it is exactly one. `kill` is the declared narrow
  //   verb for one process (`term=prune._.choice._`, ".the one word that is NOT a synonym")
  //
  // ⚠️ the kill is fire-and-forget, and deliberately so — every OTHER teardown in this
  //   file (`finalize`, `dispose`) awaits the child's exit first. two reasons it must not
  //   here: `child.onExit` is not wired until below this gate, so there is no exit promise
  //   to await; and to add one would reintroduce the exact hang this gate exists to retire
  //   — a child deaf to the signal would hold the rethrow open forever, and the enroll
  //   would never settle. the signal is sent; whether it lands is the kernel's business
  await socketServer.ready.catch((error) => {
    child.kill();
    throw error;
  });

  // mirror the child's output to the human (the invisible stream)
  const mirror = child.onData((data) => context.host.writeOut(data));

  // forward the human's keystrokes into the child
  const offInput = context.host.onInput((data) => child.write(data));

  // re-flow the child on a host resize (fidelity under a mid-run resize). the feed re-flows
  // on the SAME handler (V17), so the emulator geometry tracks the pty and a wrapped row never
  // lands on the wrong grid line — never a second resize listener
  const offResize = context.host.onResize(() => {
    // clamped on the resize path too — a host that shrinks to `0` mid-run would otherwise
    // convert a healthy clone into a permanently-withheld one, with no signal at all
    const next = asPtyGeometry(context.host.size());
    child.resize(next.cols, next.rows);
    screenFeed?.resize(next);
  });

  // forward an interrupt/terminate to the child, not the wrapper
  const offSignal = context.host.onSignal((signal) => child.kill(signal));

  // put the host tty in raw mode so the brain's own prompts drive the keys
  const restoreRaw = context.host.enterRawMode();

  // let the mirror queue behind a slow pane rather than hold the loop. acquired LAST, once the
  //   clone is live and every host wire that can throw has been set, so a failed enroll never
  //   leaves the host's stdout async; no await sits between the mirror wire and this flip
  const releaseAsyncMirror = context.host.enterAsyncMirror();

  // tear every host wire down — run on exit AND on an explicit dispose
  const unwire = (): void => {
    mirror.dispose();
    screenTap?.dispose();
    offInput();
    offResize();
    offSignal();
    restoreRaw();
  };

  // close the socket + unlink its file, so a dead clone leaves no orphan; THEN drain the mirror.
  //   the drain may wait out its bound on a frozen pane, and a signal in that window takes node's
  //   default, so the clone frees what it owns before it waits on the human's tty
  const finalize = async (): Promise<void> => {
    unwire();
    await socketServer.close();
    screenFeed?.dispose();
    delFileSync({ path: input.socketPath });
    await releaseAsyncMirror();
  };

  // settle waitForExit with the child's code once cleanup is done (parity)
  // .note = deliberate mutation — the standard promise-capture idiom: the executor
  //   runs synchronously, so `settleExit` is bound to `done` before any caller can
  //   await it; the reassignment is local and never observed mid-flight
  let settleExit: (code: number) => void = () => undefined;
  const waitForExit = new Promise<number>((done) => {
    settleExit = done;
  });
  child.onExit(({ exitCode }) => {
    // the brain-cli is gone — flip the latch FIRST, so any say still in flight is
    // NACK'd by the liveness gate before finalize closes the socket
    brainCliAlive = false;
    void finalize().then(() => settleExit(exitCode));
  });

  // dispose = kill the child, then let its exit handler finalize
  const dispose = async (): Promise<void> => {
    child.kill();
    await waitForExit;
  };

  return {
    socketPath: input.socketPath,
    pid: child.pid,
    read,
    waitForExit,
    dispose,
  };
};
