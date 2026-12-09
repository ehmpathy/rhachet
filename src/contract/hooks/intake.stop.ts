import { asCloneExchangeIntakeFaultReport } from '@src/domain.operations/clone/exchange/intake/asCloneExchangeIntakeFaultReport';
import { setCloneExchangeIntakeStop } from '@src/domain.operations/clone/exchange/intake/setCloneExchangeIntakeStop';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';

import { isAbsolute, join } from 'node:path';

/**
 * .what = a path as an absolute path, from the cwd when it is relative
 */
const asPathAbsolute = (input: { path: string }): string =>
  isAbsolute(input.path) ? input.path : join(process.cwd(), input.path);

/**
 * .what = the intake step of the Stop dispatcher: capture this clone's human turns, run each consumer
 * .why = the dispatcher's bash fast path calls this only when the clone has new transcript bytes, or a
 *   consumer is behind; one lean entry keeps the cost of a stop flat
 *
 * .usage = node intake.stop.js <manifest> <cloneDir>
 *
 * .note = stdout stays silent; the lines a stop owes go to stderr, which the dispatcher reports as a
 *   non-block
 * .note = a caller's fault exits 2 with a `✋ ConstraintError:` header, and any other fault exits 1 with a
 *   `💥 MalfunctionError:` header; the dispatcher recasts either as a non-block: an intake fault never
 *   blocks a stop
 */
const main = async (): Promise<void> => {
  const [manifest, cloneDir] = process.argv.slice(2);
  if (!manifest || !cloneDir) {
    process.stderr.write(
      '✋ ConstraintError: intake.stop takes <manifest> <cloneDir>\n' +
        '   ├─ usage = node intake.stop.js <manifest> <cloneDir>\n' +
        '   └─ fix = call it from bin/hooks.dispatch.sh, which names both; to read an intake by hand, run `rhx clone intake get`\n',
    );
    process.exit(2);
  }

  const { lines } = await setCloneExchangeIntakeStop({
    repoPath: getOneRepoPath({ from: process.cwd() }),
    cloneDir: asPathAbsolute({ path: cloneDir }),
    manifestPath: asPathAbsolute({ path: manifest }),
  });
  if (lines.length) process.stderr.write(`${lines.join('\n')}\n`);
};

main().catch((error: unknown) => {
  const report = asCloneExchangeIntakeFaultReport({ error });
  process.stderr.write(report.text);
  process.exit(report.code);
});
