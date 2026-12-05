import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { asIsoTimeStamp, now } from 'iso-time';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { setupEnrollFixture } from '@/blackbox/.test/infra/enrollCloneHarness';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { getCloneBrainDir } from '@src/domain.operations/clone/getCloneBrainDir';

const SERIAL = '3f9c0b12-7a4e-4c1d-9e2f-0a1b2c3d4e5f';
const SPAWNED_AT = asIsoTimeStamp('2026-12-05T12:00:00.000Z');

const RECORD_AT = now();
const RECORD_DAY = RECORD_AT.slice(0, 10);

/**
 * .what = the shared snapshot mask, plus the `today` count
 * .why = the count is read at command time, so a run across a utc midnight would move it
 */
const asSnapshotSafeOfIntake = (output: string): string =>
  asSnapshotSafe(output)
    .replace(/= \d+ today/g, '= <n> today')
    .replace(/"today": \d+/g, '"today": "<n>"');

/**
 * .what = one intake record, as the capture appends it to a day file
 */
const asRecordLine = (input: {
  id: string;
  text: string;
  byte: number;
  at?: string;
}): string =>
  JSON.stringify({
    id: input.id,
    at: input.at ?? RECORD_AT,
    text: input.text,
    transcript: 't1',
    byte: input.byte,
    session: 'sess-1',
  });

describe('rhx clone intake (acceptance)', () => {
  given('[case1] a clone with three records in its intake, and a role that declares one consumer', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'clone-intake' });
      setupEnrollFixture({ dir });
      const planted = await genSampleCloneOndisk({
        repoPath: dir,
        serial: SERIAL,
        slug: null,
        socketEligible: false,
        spawnedAt: SPAWNED_AT,
      });

      // the consumer the role declared, as the manifest names it
      const manifestPath = getHookDispatchManifestPathOfBrainDir({
        brainDir: getCloneBrainDir({
          actorDir: planted.actorDir,
          spawnedAt: SPAWNED_AT,
        }),
      });
      mkdirSync(dirname(manifestPath), { recursive: true });
      writeFileSync(
        manifestPath,
        [
          '# rhachet hooks.dispatch manifest v1',
          [
            'Stop',
            'intake:inbox',
            '5',
            'repo=test/role=tester',
            'foreign',
            '',
            '',
            '',
            'cat > /dev/null',
            '',
          ].join('\x1f'),
          '',
        ].join('\n'),
      );

      // three human turns, kept by an earlier stop
      const intakeDir = join(planted.cloneDir, '.intake');
      mkdirSync(intakeDir, { recursive: true });
      writeFileSync(
        join(intakeDir, `${RECORD_DAY}.jsonl`),
        [
          asRecordLine({ id: 'aaaaaaaaaaaa', text: 'first turn', byte: 0 }),
          asRecordLine({ id: 'bbbbbbbbbbbb', text: 'second turn', byte: 100 }),
          asRecordLine({ id: 'cccccccccccc', text: 'third turn', byte: 200 }),
          '',
        ].join('\n'),
      );
      return { dir };
    });

    const run = (args: string[]) =>
      invokeRhachetCliBinary({
        args: ['clone', 'intake', ...args],
        cwd: scene.dir,
        logOnError: false,
      });

    when('[t0] the intake is read as a whole', () => {
      const result = useThen('exits 0', () => run(['get', `@:${SERIAL}`]));

      then('it names the records and the consumer', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('inbox');
        expect(asSnapshotSafeOfIntake(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] the consumer has absorbed naught, and its records are read', () => {
      const result = useThen('exits 0', () =>
        run(['get', `@:${SERIAL}`, '--for', 'inbox', '--output', 'json']),
      );

      then('all three records are past its cursor', () => {
        expect(result.status).toEqual(0);
        const parsed = JSON.parse(result.stdout) as { records: unknown[] };
        expect(parsed.records).toHaveLength(3);
        expect(asSnapshotSafeOfIntake(JSON.stringify(parsed, null, 2))).toMatchSnapshot();
      });

      then('the tree shows each record past the cursor', () => {
        const tree = run(['get', `@:${SERIAL}`, '--for', 'inbox']);
        expect(tree.status).toEqual(0);
        expect(asSnapshotSafeOfIntake(tree.stdout)).toMatchSnapshot();
      });
    });

    when('[t1b] the consumer absorbs through the first record, in json', () => {
      const result = useThen('exits 0', () =>
        run([
          'set',
          `@:${SERIAL}`,
          '--as',
          'absorbed',
          '--for',
          'inbox',
          '--through',
          'aaaaaaaaaaaa',
          '--output',
          'json',
        ]),
      );

      then('the body names the move forward, with the records it left behind', () => {
        expect(result.status).toEqual(0);
        const parsed = JSON.parse(result.stdout) as { absorbed: number };
        expect(parsed.absorbed).toEqual(1);
        expect(asSnapshotSafeOfIntake(JSON.stringify(parsed, null, 2))).toMatchSnapshot();
      });
    });

    when('[t2] the consumer absorbs through the second record', () => {
      const result = useThen('exits 0', () =>
        run([
          'set',
          `@:${SERIAL}`,
          '--as',
          'absorbed',
          '--for',
          'inbox',
          '--through',
          'bbbbbbbbbbbb',
        ]),
      );

      then('the cursor moves, and one record is left behind it', () => {
        expect(result.status).toEqual(0);
        expect(asSnapshotSafeOfIntake(result.stdout)).toMatchSnapshot();
      });

      then('a read past the cursor shows the third record alone', () => {
        const after = run([
          'get',
          `@:${SERIAL}`,
          '--for',
          'inbox',
          '--output',
          'json',
        ]);
        const parsed = JSON.parse(after.stdout) as {
          records: { text: string }[];
        };
        expect(parsed.records.flatMap((record) => [record.text])).toEqual([
          'third turn',
        ]);
      });
    });

    when('[t3] the consumer is told to absorb back to the first record', () => {
      const result = useThen('exits 2', () =>
        run([
          'set',
          `@:${SERIAL}`,
          '--as',
          'absorbed',
          '--for',
          'inbox',
          '--through',
          'aaaaaaaaaaaa',
        ]),
      );

      then('it is refused, since an absorb never moves a cursor back', () => {
        expect(result.status).toEqual(2);
        expect(asSnapshotSafeOfIntake(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t4] a consumer the role never declared is named', () => {
      const result = useThen('exits 2', () =>
        run(['get', `@:${SERIAL}`, '--for', 'ghost']),
      );

      then('it is refused, and the declared consumers are named', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain(
          "no role declares a consumer named 'ghost'",
        );
        expect(asSnapshotSafeOfIntake(result.stderr)).toMatchSnapshot();
      });

      then('an absorb for it is refused the same way', () => {
        const set = run([
          'set',
          `@:${SERIAL}`,
          '--as',
          'absorbed',
          '--for',
          'ghost',
        ]);
        expect(set.status).toEqual(2);
        expect(set.stderr).toContain("no role declares a consumer named 'ghost'");
        expect(asSnapshotSafeOfIntake(set.stderr)).toMatchSnapshot();
      });
    });

    when('[t5] set is called with no status', () => {
      const result = useThen('exits 2', () =>
        run(['set', `@:${SERIAL}`, '--for', 'inbox']),
      );

      then('it is refused, with the call named that works', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('--as absorbed');
        expect(asSnapshotSafeOfIntake(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t6] the consumer is told to absorb through an id the intake never kept', () => {
      const result = useThen('exits 2', () =>
        run([
          'set',
          `@:${SERIAL}`,
          '--as',
          'absorbed',
          '--for',
          'inbox',
          '--through',
          'zzzzzzzzzzzz',
        ]),
      );

      then('it is refused, and names the id', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no intake record has that id');
        expect(asSnapshotSafeOfIntake(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t7] the consumer absorbs with no --through', () => {
      const result = useThen('exits 0', () =>
        run(['set', `@:${SERIAL}`, '--as', 'absorbed', '--for', 'inbox']),
      );

      then('the cursor moves through the last record the intake keeps', () => {
        expect(result.status).toEqual(0);
        expect(asSnapshotSafeOfIntake(result.stdout)).toMatchSnapshot();
      });

      then('the json shape of a set is stable', () => {
        const again = run([
          'set',
          `@:${SERIAL}`,
          '--as',
          'absorbed',
          '--for',
          'inbox',
          '--output',
          'json',
        ]);
        expect(again.status).toEqual(0);
        expect(asSnapshotSafeOfIntake(again.stdout)).toMatchSnapshot();
      });
    });

    when('[t8] the consumer has caught up, and its records are read', () => {
      const result = useThen('exits 0', () =>
        run(['get', `@:${SERIAL}`, '--for', 'inbox']),
      );

      then('it says the consumer is caught up', () => {
        expect(result.status).toEqual(0);
        expect(asSnapshotSafeOfIntake(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t9] the help is read', () => {
      const result = useThen('exits 0', () => run(['set', '--help']));

      then('it names the call that works', () => {
        expect(result.status).toEqual(0);
        expect(asSnapshotSafeOfIntake(result.stdout)).toMatchSnapshot();
      });

      then('the help of get names the call that works', () => {
        const help = run(['get', '--help']);
        expect(help.status).toEqual(0);
        expect(asSnapshotSafeOfIntake(help.stdout)).toMatchSnapshot();
      });

      then('the help of the intake names both verbs', () => {
        const help = run(['--help']);
        expect(help.status).toEqual(0);
        expect(asSnapshotSafeOfIntake(help.stdout)).toMatchSnapshot();
      });
    });

    when('[t10] the intake is read as a whole, in json', () => {
      const result = useThen('exits 0', () =>
        run(['get', `@:${SERIAL}`, '--output', 'json']),
      );

      then('the body names the consumers, each with its cursor', () => {
        expect(result.status).toEqual(0);
        const parsed = JSON.parse(result.stdout) as { consumers: unknown[] };
        expect(parsed.consumers).toHaveLength(1);
        expect(asSnapshotSafeOfIntake(JSON.stringify(parsed, null, 2))).toMatchSnapshot();
      });
    });

    when('[t11] an address names no clone', () => {
      const got = useThen('exits 2', () => run(['get', '@:no-such-clone']));
      const set = useThen('exits 2', () =>
        run(['set', '@:no-such-clone', '--as', 'absorbed', '--for', 'inbox']),
      );

      then('a read is refused, and names the address', () => {
        expect(got.status).toEqual(2);
        expect(got.stderr).toContain("no clone answers to '@:no-such-clone'");
        expect(asSnapshotSafeOfIntake(got.stderr)).toMatchSnapshot();
      });

      then('an absorb is refused the same way', () => {
        expect(set.status).toEqual(2);
        expect(set.stderr).toContain("no clone answers to '@:no-such-clone'");
        expect(asSnapshotSafeOfIntake(set.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case3] a clone whose intake keeps no record yet', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'clone-intake-empty' });
      setupEnrollFixture({ dir });
      const planted = await genSampleCloneOndisk({
        repoPath: dir,
        serial: SERIAL,
        slug: null,
        socketEligible: false,
        spawnedAt: SPAWNED_AT,
      });
      const manifestPath = getHookDispatchManifestPathOfBrainDir({
        brainDir: getCloneBrainDir({
          actorDir: planted.actorDir,
          spawnedAt: SPAWNED_AT,
        }),
      });
      mkdirSync(dirname(manifestPath), { recursive: true });
      writeFileSync(
        manifestPath,
        [
          '# rhachet hooks.dispatch manifest v1',
          [
            'Stop',
            'intake:inbox',
            '5',
            'repo=test/role=tester',
            'foreign',
            '',
            '',
            '',
            'cat > /dev/null',
            '',
          ].join('\x1f'),
          '',
        ].join('\n'),
      );
      return { dir };
    });

    when('[t0] a consumer absorbs with no --through', () => {
      const result = useThen('exits 2', () =>
        invokeRhachetCliBinary({
          args: ['clone', 'intake', 'set', `@:${SERIAL}`, '--as', 'absorbed', '--for', 'inbox'],
          cwd: scene.dir,
          logOnError: false,
        }),
      );

      then('it is refused, since there is no record to absorb', () => {
        expect(result.status).toEqual(2);
        expect(asSnapshotSafeOfIntake(result.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case2] a call from outside a clone, with no address', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'clone-intake-outside' });
      setupEnrollFixture({ dir });
      return { dir };
    });

    when('[t0] the intake is read', () => {
      const result = useThen('exits 2', () =>
        invokeRhachetCliBinary({
          args: ['clone', 'intake', 'get'],
          cwd: scene.dir,
          // blank, since the run may itself sit in a clone that exports a serial
          env: { RHACHET_CLONE_SERIAL: '' },
          logOnError: false,
        }),
      );

      then('it is refused, and names the clone to act on', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no clone to act on the intake of');
        expect(asSnapshotSafeOfIntake(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t1] a cursor is moved', () => {
      const result = useThen('exits 2', () =>
        invokeRhachetCliBinary({
          args: ['clone', 'intake', 'set', '--as', 'absorbed', '--for', 'inbox'],
          cwd: scene.dir,
          env: { RHACHET_CLONE_SERIAL: '' },
          logOnError: false,
        }),
      );

      then('it is refused the same way, with the set call in the echo', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no clone to act on the intake of');
        expect(asSnapshotSafeOfIntake(result.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case4] a clone whose role declares no consumer', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'clone-intake-no-consumer' });
      setupEnrollFixture({ dir });
      const planted = await genSampleCloneOndisk({
        repoPath: dir,
        serial: SERIAL,
        slug: null,
        socketEligible: false,
        spawnedAt: SPAWNED_AT,
      });

      // a manifest that names no intake consumer
      const manifestPath = getHookDispatchManifestPathOfBrainDir({
        brainDir: getCloneBrainDir({
          actorDir: planted.actorDir,
          spawnedAt: SPAWNED_AT,
        }),
      });
      mkdirSync(dirname(manifestPath), { recursive: true });
      writeFileSync(manifestPath, '# rhachet hooks.dispatch manifest v1\n');
      return { dir };
    });

    when('[t0] the intake is read as a whole', () => {
      const result = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['clone', 'intake', 'get', `@:${SERIAL}`],
          cwd: scene.dir,
          logOnError: false,
        }),
      );

      then('it says no consumer is declared', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('none declared');
        expect(asSnapshotSafeOfIntake(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case6] a verb the intake does not have', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'clone-intake-typo' });
      setupEnrollFixture({ dir });
      return { dir };
    });

    when('[t0] a typo of a verb is run', () => {
      const result = useThen('exits 2', () =>
        invokeRhachetCliBinary({
          args: ['clone', 'intake', 'gt'],
          cwd: scene.dir,
          logOnError: false,
        }),
      );

      then('it is refused, and the two verbs are named', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain("rhx clone intake has no verb 'gt'");
        expect(asSnapshotSafeOfIntake(result.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case5] a call from inside a clone, with no address, over two day files', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'clone-intake-inside' });
      setupEnrollFixture({ dir });
      const planted = await genSampleCloneOndisk({
        repoPath: dir,
        serial: SERIAL,
        slug: null,
        socketEligible: false,
        spawnedAt: SPAWNED_AT,
      });

      // the one consumer the role declared
      const manifestPath = getHookDispatchManifestPathOfBrainDir({
        brainDir: getCloneBrainDir({
          actorDir: planted.actorDir,
          spawnedAt: SPAWNED_AT,
        }),
      });
      mkdirSync(dirname(manifestPath), { recursive: true });
      writeFileSync(
        manifestPath,
        [
          '# rhachet hooks.dispatch manifest v1',
          [
            'Stop',
            'intake:inbox',
            '5',
            'repo=test/role=tester',
            'foreign',
            '',
            '',
            '',
            'cat > /dev/null',
            '',
          ].join('\x1f'),
          '',
        ].join('\n'),
      );

      // one record on an earlier day, two on the current day
      const intakeDir = join(planted.cloneDir, '.intake');
      mkdirSync(intakeDir, { recursive: true });
      writeFileSync(
        join(intakeDir, '2026-12-04.jsonl'),
        `${asRecordLine({ id: 'aaaaaaaaaaaa', text: 'earlier turn', byte: 0, at: '2026-12-04T10:00:00.000Z' })}\n`,
      );
      writeFileSync(
        join(intakeDir, `${RECORD_DAY}.jsonl`),
        [
          asRecordLine({ id: 'bbbbbbbbbbbb', text: 'second turn', byte: 100 }),
          asRecordLine({ id: 'cccccccccccc', text: 'third turn', byte: 200 }),
          '',
        ].join('\n'),
      );
      return { dir };
    });

    // the serial comes from the env a clone's brain cli carries, so no address is named
    const run = (args: string[]) =>
      invokeRhachetCliBinary({
        args: ['clone', 'intake', ...args],
        cwd: scene.dir,
        env: { RHACHET_CLONE_SERIAL: SERIAL },
        logOnError: false,
      });

    when('[t0] the intake is read as a whole', () => {
      const result = useThen('exits 0', () => run(['get']));

      then('it names the clone of the env serial, with records across two days', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('across 2 days');
        expect(asSnapshotSafeOfIntake(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] the consumer absorbs through the second record', () => {
      const result = useThen('exits 0', () =>
        run([
          'set',
          '--as',
          'absorbed',
          '--for',
          'inbox',
          '--through',
          'bbbbbbbbbbbb',
        ]),
      );

      then('two records are absorbed, across both day files', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('2 records absorbed');
        expect(asSnapshotSafeOfIntake(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t2] the records past the cursor are read', () => {
      const result = useThen('exits 0', () =>
        run(['get', '--for', 'inbox']),
      );

      then('one record is left, and the tree says so in the singular', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('1 record');
        expect(asSnapshotSafeOfIntake(result.stdout)).toMatchSnapshot();
      });
    });
  });
});
