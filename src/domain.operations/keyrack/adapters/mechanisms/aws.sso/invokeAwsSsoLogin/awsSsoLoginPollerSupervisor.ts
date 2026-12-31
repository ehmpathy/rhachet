/**
 * .what = the source of the supervisor that runs the detached `aws sso login` poller
 * .why = a poller left behind for a robot must end by itself, on a bound keyrack owns, rather than
 *        on the aws cli's own code expiry, which keyrack cannot see or prove:
 *        - it runs `aws <argv>` with the supervisor's own output streams (the log file)
 *        - past the bound it stops the cli, so no poller outlives the code it waits on
 *        - a signal sent to the supervisor (the live-reader bound) reaches the cli too
 *        - it exits as the cli exited: the same code, or the same signal
 *
 * .note = passed to `node -e`, so the spawn needs no file on disk; argv = [boundMs, ...awsArgv]
 */
export const AWS_SSO_LOGIN_POLLER_SUPERVISOR = `
const { spawn } = require('node:child_process');
const [boundMs, ...argv] = process.argv.slice(1);
const child = spawn('aws', argv, { stdio: 'inherit' });
const timer = setTimeout(() => child.kill('SIGTERM'), Number(boundMs));
const relay = (signal) => () => child.kill(signal);
for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(signal, relay(signal));
child.on('error', (error) => {
  clearTimeout(timer);
  process.stderr.write('aws sso login poller fault: ' + error.message + '\\n');
  process.exit(127);
});
child.on('exit', (code, signal) => {
  clearTimeout(timer);
  if (signal) {
    process.removeAllListeners(signal);
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code === null ? 1 : code);
});
`;
