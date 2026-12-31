import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import { asCloneExchangeIntakeAbsorbedText } from '@src/domain.operations/clone/exchange/intake/asCloneExchangeIntakeAbsorbedText';
import { asCloneExchangeIntakeRecordsText } from '@src/domain.operations/clone/exchange/intake/asCloneExchangeIntakeRecordsText';
import { asCloneExchangeIntakeSummaryText } from '@src/domain.operations/clone/exchange/intake/asCloneExchangeIntakeSummaryText';
import { getAllCloneExchangeIntakeRecords } from '@src/domain.operations/clone/exchange/intake/getAllCloneExchangeIntakeRecords';
import { getAllCloneExchangeIntakeRecordsPastCursor } from '@src/domain.operations/clone/exchange/intake/getAllCloneExchangeIntakeRecordsPastCursor';
import { getOneCloneExchangeIntakeConsumer } from '@src/domain.operations/clone/exchange/intake/getOneCloneExchangeIntakeConsumer';
import { getOneCloneExchangeIntakeCursor } from '@src/domain.operations/clone/exchange/intake/getOneCloneExchangeIntakeCursor';
import { getOneCloneExchangeIntakeScope } from '@src/domain.operations/clone/exchange/intake/getOneCloneExchangeIntakeScope';
import { getOneCloneExchangeIntakeSummary } from '@src/domain.operations/clone/exchange/intake/getOneCloneExchangeIntakeSummary';
import { setCloneExchangeIntakeCursorUnderLock } from '@src/domain.operations/clone/exchange/intake/setCloneExchangeIntakeCursorUnderLock';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { relative } from 'node:path';
import { asCliOutputMode } from './asCliOutputMode';
import { getCliInvocationArgs } from './getCliInvocationArgs';
import { renderCliOutput } from './renderCliOutput';
import { withCliOutputErrors } from './withCliOutputErrors';

/**
 * .what = register `rhx clone intake get | set` on the clone group
 * .why =
 *   - the intake is one clone's log of what its human typed; `get` reads it, `set` moves a consumer's
 *     cursor through it. two verbs, as the rest of the clone cli
 *   - `get` never moves a cursor. `get --for <consumer>` shows the records past that consumer's cursor
 *   - `set --as absorbed --for <consumer>` moves the cursor forward, never back
 *
 * .note = with no address, the clone is the one the caller runs in (its env serial); outside a clone,
 *   an address is required
 */
export const invokeCloneIntake = ({ clone }: { clone: Command }): void => {
  const intake = clone
    .command('intake')
    .description("read a clone's human intake, and move a consumer's cursor");

  // get: the intake, or one consumer's records past its cursor
  intake
    .command('get [address]')
    .description(
      "show a clone's intake, or with --for the records past one consumer's cursor, as in rhx clone intake get [@:<slug|serial>] [--for <consumer>]",
    )
    .option(
      '--for <consumer>',
      "a consumer's slug, to show the records past its cursor",
    )
    .option('--output <mode>', 'output mode, tree or json', 'tree')
    .action(
      async (
        address: string | undefined,
        opts: { for?: string; output?: string },
      ) => {
        await withCliOutputErrors({
          args: getCliInvocationArgs({ command: clone }),
          outputRaw: opts.output,
          run: async () => {
            const mode = asCliOutputMode({ raw: opts.output });
            const repoPath = getOneRepoPath({ from: process.cwd() });
            const scope = getOneCloneExchangeIntakeScope({
              repoPath,
              address: address ?? null,
              serial: process.env[CLONE_ENV_KEYS.serial] ?? null,
            });

            // one consumer's records past its cursor
            if (opts.for) {
              getOneCloneExchangeIntakeConsumer({
                manifestPath: scope.manifestPath,
                consumer: opts.for,
              });
              const cursor = getOneCloneExchangeIntakeCursor({
                intakeDir: scope.intakeDir,
                consumer: opts.for,
              });
              const records = getAllCloneExchangeIntakeRecordsPastCursor({
                records: getAllCloneExchangeIntakeRecords({
                  intakeDir: scope.intakeDir,
                }),
                cursor: cursor.through,
              });
              console.log(
                renderCliOutput({
                  mode,
                  tree: asCloneExchangeIntakeRecordsText({ cursor, records }),
                  data: { cursor, records },
                }),
              );
              return;
            }

            // the intake as a whole
            const summary = getOneCloneExchangeIntakeSummary({
              intakeDir: scope.intakeDir,
              manifestPath: scope.manifestPath,
            });
            console.log(
              renderCliOutput({
                mode,
                tree: asCloneExchangeIntakeSummaryText({
                  address: scope.address,
                  serial: scope.serial,
                  dir: relative(repoPath, scope.intakeDir),
                  summary,
                }),
                data: {
                  address: scope.address,
                  serial: scope.serial,
                  ...summary,
                },
              }),
            );
          },
        });
      },
    );

  // set: a consumer's cursor, moved forward
  intake
    .command('set [address]')
    .description(
      "move a consumer's cursor forward, as in rhx clone intake set --as absorbed --for <consumer> [--through <id>] [@:<slug|serial>]",
    )
    .option('--as <status>', 'the status to set, absorbed')
    .option('--for <consumer>', "the consumer's slug")
    .option(
      '--through <id>',
      'the id of the last record absorbed; defaults to the last record the intake keeps',
    )
    .option('--output <mode>', 'output mode, tree or json', 'tree')
    .action(
      async (
        address: string | undefined,
        opts: { as?: string; for?: string; through?: string; output?: string },
      ) => {
        await withCliOutputErrors({
          args: getCliInvocationArgs({ command: clone }),
          outputRaw: opts.output,
          run: async () => {
            const mode = asCliOutputMode({ raw: opts.output });

            // the one status a cursor takes, and the consumer it is for
            if (opts.as !== 'absorbed' || !opts.for)
              throw new ConstraintError(
                'set takes --as absorbed and --for <consumer>',
                {
                  hint: 'rhx clone intake set --as absorbed --for <consumer> [--through <id>]',
                  as: opts.as ?? null,
                  for: opts.for ?? null,
                },
              );

            const scope = getOneCloneExchangeIntakeScope({
              repoPath: getOneRepoPath({ from: process.cwd() }),
              address: address ?? null,
              serial: process.env[CLONE_ENV_KEYS.serial] ?? null,
            });
            getOneCloneExchangeIntakeConsumer({
              manifestPath: scope.manifestPath,
              consumer: opts.for,
            });

            // under the cursor's own lock, so a stop that absorbs the same consumer takes turns with this set;
            // the records are read inside it, and the id to move through is the one given, else the last record
            const moved = await setCloneExchangeIntakeCursorUnderLock({
              repoPath: getOneRepoPath({ from: process.cwd() }),
              intakeDir: scope.intakeDir,
              consumer: opts.for,
              through: opts.through ?? null,
              getRecords: () =>
                getAllCloneExchangeIntakeRecords({
                  intakeDir: scope.intakeDir,
                }),
              isBackwardTolerated: false,
            });
            const { records, ...cursor } = moved;
            const through = cursor.now;
            console.log(
              renderCliOutput({
                mode,
                tree: asCloneExchangeIntakeAbsorbedText({
                  consumer: opts.for,
                  through,
                  was: cursor.was,
                  now: cursor.now,
                  absorbed: cursor.absorbed,
                  behind: getAllCloneExchangeIntakeRecordsPastCursor({
                    records,
                    cursor: cursor.now,
                  }).length,
                }),
                data: { consumer: opts.for, ...cursor },
              }),
            );
          },
        });
      },
    );

  // refuse an operand that names no verb, as the clone group does
  // .note = a sync throw here reaches invoke's top-level catch, which frames it
  intake.on('command:*', (operands: string[]) => {
    const operand = operands[0] ?? '';
    throw new ConstraintError(`rhx clone intake has no verb '${operand}'`, {
      operand,
      hint: 'read an intake with `rhx clone intake get`, or move a consumer cursor with `rhx clone intake set --as absorbed --for <consumer>`',
    });
  });
};
