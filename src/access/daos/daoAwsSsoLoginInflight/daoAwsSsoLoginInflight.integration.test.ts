import { now } from 'iso-time';
import { getError, given, then, when } from 'test-fns';

import { useRuntimeDirScene } from '@src/.test/infra/useRuntimeDirScene';
import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';

import {
  chmodSync,
  existsSync,
  mkdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

const target = { target: 'sso-session:acme', configFile: null };

describe('daoAwsSsoLoginInflight', () => {
  given('[case1] the paths for a login target', () => {
    const runtimeDir = useRuntimeDirScene({
      slug: 'dao-sso-inflight-c1',
      isolateAwsConfig: false,
    });

    when('[t0] the paths are read', () => {
      then("both sit in this user's own dir, within the runtime dir", () => {
        const paths = daoAwsSsoLoginInflight.getOnePaths(target);
        const dirOwn = join(
          runtimeDir.path,
          `keyrack.sso-login.${process.getuid?.()}`,
        );
        expect(dirname(paths.record)).toEqual(dirOwn);
        expect(dirname(paths.log)).toEqual(dirOwn);
        expect(paths.record).toMatch(/keyrack\.sso-login\.[0-9a-f]{16}\.json$/);
        expect(paths.log).toMatch(/keyrack\.sso-login\.[0-9a-f]{16}\.log$/);
        expect(paths.base).toMatch(/keyrack\.sso-login\.[0-9a-f]{16}$/);
        expect(paths.record).toEqual(`${paths.base}.json`);
      });

      then('one target reads the same paths each time', () => {
        expect(daoAwsSsoLoginInflight.getOnePaths(target)).toEqual(
          daoAwsSsoLoginInflight.getOnePaths(target),
        );
      });

      then(
        'another login target or another config file reads other paths',
        () => {
          const base = daoAwsSsoLoginInflight.getOnePaths(target).record;
          expect(
            daoAwsSsoLoginInflight.getOnePaths({
              ...target,
              target: 'sso-session:other',
            }).record,
          ).not.toEqual(base);
          expect(
            daoAwsSsoLoginInflight.getOnePaths({
              ...target,
              configFile: '/tmp/other/config',
            }).record,
          ).not.toEqual(base);
        },
      );
    });
  });

  given('[case2] a cold slot', () => {
    useRuntimeDirScene({
      slug: 'dao-sso-inflight-c2',
      isolateAwsConfig: false,
    });

    when('[t0] the record is read', () => {
      then('it reads as absent', () => {
        const paths = daoAwsSsoLoginInflight.getOnePaths(target);
        expect(
          daoAwsSsoLoginInflight.getOne({ recordPath: paths.record }),
        ).toEqual(null);
        expect(
          daoAwsSsoLoginInflight.getOneAgeMs({ recordPath: paths.record }),
        ).toEqual(null);
      });
    });

    when('[t1] two racers claim the slot', () => {
      then('the first wins, the second loses', () => {
        const paths = daoAwsSsoLoginInflight.getOnePaths(target);
        const first = daoAwsSsoLoginInflight.findsertClaim({
          recordPath: paths.record,
        });
        const second = daoAwsSsoLoginInflight.findsertClaim({
          recordPath: paths.record,
        });
        expect(first).toEqual({ claimed: true });
        expect(second).toEqual({ claimed: false });
      });

      then('the claimed slot reads as claimed, with a fresh age', () => {
        const paths = daoAwsSsoLoginInflight.getOnePaths(target);
        expect(
          daoAwsSsoLoginInflight.getOne({ recordPath: paths.record }),
        ).toEqual('claimed');
        const ageMs = daoAwsSsoLoginInflight.getOneAgeMs({
          recordPath: paths.record,
        });
        expect(ageMs).not.toEqual(null);
        expect(ageMs).toBeLessThan(10_000);
      });
    });
  });

  given('[case3] a claimed slot whose pid is written', () => {
    useRuntimeDirScene({
      slug: 'dao-sso-inflight-c3',
      isolateAwsConfig: false,
    });
    const startedAt = now();

    when('[t0] the record is set, then read', () => {
      then('it reads back the pid and the start', () => {
        const paths = daoAwsSsoLoginInflight.getOnePaths(target);
        daoAwsSsoLoginInflight.findsertClaim({ recordPath: paths.record });
        daoAwsSsoLoginInflight.upsert({
          recordPath: paths.record,
          record: { pid: 4242, startedAt },
        });
        expect(
          daoAwsSsoLoginInflight.getOne({ recordPath: paths.record }),
        ).toEqual({ pid: 4242, startedAt });
      });
    });

    when(
      '[t1] the record is deleted with the record the caller judged spent',
      () => {
        then(
          'the record is gone, the log stays for a peer watcher, and a second delete is a no-op',
          () => {
            const paths = daoAwsSsoLoginInflight.getOnePaths(target);
            writeFileSync(paths.log, 'Then enter the code:\n\nMOCK-CODE\n');
            const first = daoAwsSsoLoginInflight.del({
              ...target,
              expect: { pid: 4242, startedAt },
            });
            expect(first).toEqual({ deleted: true });
            expect(existsSync(paths.record)).toEqual(false);
            expect(existsSync(paths.log)).toEqual(true);
            const second = daoAwsSsoLoginInflight.del({
              ...target,
              expect: { pid: 4242, startedAt },
            });
            expect(second).toEqual({ deleted: false });
          },
        );
      },
    );

    when('[t2] a peer claimed the slot anew after the caller read it', () => {
      then('the delete leaves the peer record in place', () => {
        const paths = daoAwsSsoLoginInflight.getOnePaths(target);
        daoAwsSsoLoginInflight.findsertClaim({ recordPath: paths.record });
        daoAwsSsoLoginInflight.upsert({
          recordPath: paths.record,
          record: { pid: 5151, startedAt },
        });
        const result = daoAwsSsoLoginInflight.del({
          ...target,
          expect: { pid: 4242, startedAt },
        });
        expect(result).toEqual({ deleted: false });
        expect(
          daoAwsSsoLoginInflight.getOne({ recordPath: paths.record }),
        ).toEqual({ pid: 5151, startedAt });
      });
    });
  });

  given('[case4] a record torn mid-write', () => {
    useRuntimeDirScene({
      slug: 'dao-sso-inflight-c4',
      isolateAwsConfig: false,
    });

    when('[t0] the record is read', () => {
      then('it reads as claimed, never as a record', () => {
        daoAwsSsoLoginInflight.findsertDir();
        const paths = daoAwsSsoLoginInflight.getOnePaths(target);
        writeFileSync(paths.record, '{"pid":42');
        expect(
          daoAwsSsoLoginInflight.getOne({ recordPath: paths.record }),
        ).toEqual('claimed');
      });
    });
  });

  given('[case5] a record whose shape the dao never wrote', () => {
    useRuntimeDirScene({
      slug: 'dao-sso-inflight-c5',
      isolateAwsConfig: false,
    });

    when('[t0] the record is read', () => {
      then('it reads as claimed, so its pid is never trusted', () => {
        daoAwsSsoLoginInflight.findsertDir();
        const paths = daoAwsSsoLoginInflight.getOnePaths(target);
        writeFileSync(paths.record, '{"pid":"0","startedAt":"soon"}');
        expect(
          daoAwsSsoLoginInflight.getOne({ recordPath: paths.record }),
        ).toEqual('claimed');
      });
    });
  });

  given("[case9] the dir that holds this user's records", () => {
    const runtimeDir = useRuntimeDirScene({
      slug: 'dao-sso-inflight-c9',
      isolateAwsConfig: false,
    });
    const dirOwn = () =>
      join(runtimeDir.path, `keyrack.sso-login.${process.getuid?.()}`);

    when('[t0] no dir is there yet', () => {
      then('it is created with access for this user alone', () => {
        rmSync(dirOwn(), { recursive: true, force: true });
        const { dir } = daoAwsSsoLoginInflight.findsertDir();
        expect(dir).toEqual(dirOwn());
        expect(statSync(dir).mode & 0o777).toEqual(0o700);
      });

      then('a second call finds it, idempotent', () => {
        expect(daoAwsSsoLoginInflight.findsertDir()).toEqual({ dir: dirOwn() });
      });
    });

    when('[t1] the dir is open to other users', () => {
      then(
        'it is refused, since another user could have planted its records',
        () => {
          rmSync(dirOwn(), { recursive: true, force: true });
          mkdirSync(dirOwn());
          chmodSync(dirOwn(), 0o777);
          const error = getError(() => daoAwsSsoLoginInflight.findsertDir());
          expect(error.message).toContain(
            "the sso login dir is not this user's own",
          );
          rmSync(dirOwn(), { recursive: true, force: true });
        },
      );
    });

    when('[t2] the dir is a symlink to a dir elsewhere', () => {
      then('it is refused', () => {
        rmSync(dirOwn(), { recursive: true, force: true });
        const elsewhere = join(runtimeDir.path, 'elsewhere');
        mkdirSync(elsewhere, { mode: 0o700 });
        symlinkSync(elsewhere, dirOwn());
        const error = getError(() => daoAwsSsoLoginInflight.findsertDir());
        expect(error.message).toContain(
          "the sso login dir is not this user's own",
        );
        rmSync(dirOwn(), { force: true });
      });
    });
  });
});
