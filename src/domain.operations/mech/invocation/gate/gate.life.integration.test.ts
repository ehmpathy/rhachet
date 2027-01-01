import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';

import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

jest.setTimeout(60_000);

const useGate = (slug: string): Gate => {
  const gate = useBeforeAll(() =>
    genSampleMechGate({
      slug,
      files: {
        own: [
          'skills: { say.hello: { budget: { time: { wall: PT0.5S, cpu: PT20S } } } }',
        ],
      },
    }),
  );
  afterAll(() => gate.teardown());
  return gate;
};

/** each line of the ledger, by which invocation it is of */
const slugsOf = (gate: Gate): string[] =>
  gate.getAllRecords().flatMap((record) => [record.slug]);

describe('mech.gate, whose an invocation is', () => {
  given('[case1] many that begin and end side by side', () => {
    const gate = useGate('life-many');
    when('[t0] each looks at the files of all the others', () => {
      then('none is taken for dead', async () => {
        const all = await Promise.all(
          Array.from({ length: 8 }, async () => {
            const exits: (number | null)[] = [];
            for (let n = 0; n < 25; n++)
              exits.push((await gate.invoke({ does: 'exit 0' })).exit);
            return exits;
          }),
        );
        expect(new Set(all.flat())).toEqual(new Set([0]));
        const records = gate.getAllRecords();
        expect(records.length).toEqual(200);
        expect(
          records.filter(({ outcome }) => outcome.how !== 'ended'),
        ).toEqual([]);
        expect(gate.getAllFiles()).toEqual([]);
        expect(gate.getAllNodes()).toEqual([]);
      });
    });
  });

  given('[case2] a gate that dies at its settler', () => {
    const gate = useGate('life-settler');
    when('[t0] the next gate begins', () => {
      then('that strike is settled by it, once', async () => {
        gate.setPeer('kill -9 $PPID');
        const said = await gate.invoke({ does: 'sleep 30' });
        expect(said.signal).toEqual('SIGKILL');
        const [slug] = gate.getAllFiles();
        const [owed] = gate.getAllRecordsOwed();
        expect(owed).toMatchObject({
          slug,
          outcome: { how: 'cancelled', cause: 'time.wall' },
        });

        gate.setPeer('');
        await gate.invoke({ does: 'exit 0' });
        await getUntilSo(() => gate.getAllFiles().length === 0);
        expect(
          gate.getAsked().filter((line) => line === `invocation\t${slug}`),
        ).toHaveLength(2);
      });
    });
  });

  given('[case3] a gate that dies as its invocation is at work', () => {
    const gate = useGate('life-dead');
    when('[t0] ten begin at once after that', () => {
      then('one of them records it, and none of it is alive', async () => {
        const up = join(gate.repo.gitroot, 'up');
        const { gate: child, said } = gate.start({
          does: 'setsid sleep 30 & echo > up; wait',
        });
        await getUntilSo(() => existsSync(up));
        child.kill('SIGKILL');
        await once(child, 'exit');
        await Promise.all(
          Array.from({ length: 10 }, () => gate.invoke({ does: 'exit 0' })),
        );
        await said;
        await getUntilSo(() => gate.getAllFiles().length === 0);
        const lost = gate
          .getAllRecords()
          .filter(({ outcome }) => outcome.how === 'lost');
        const asked = gate
          .getAsked()
          .filter((line) => line.startsWith('invocation\t'));
        expect(lost.length + asked.length).toEqual(1);
        expect(gate.getAllPids()).toEqual([]);
        expect(gate.getAllNodes()).toEqual([]);
        expect(new Set(slugsOf(gate)).size).toEqual(slugsOf(gate).length);
      });
    });
  });

  given('[case4] what an invocation with no budget left behind', () => {
    const gate = useBeforeAll(() =>
      genSampleMechGate({ slug: 'life-free', files: {} }),
    );
    afterAll(() => gate.teardown());
    when('[t0] others begin and end', () => {
      then('it goes on', async () => {
        const { stdout } = await gate.invoke({
          does: 'sleep 30 > /dev/null 2>&1 & echo $!',
        });
        for (let n = 0; n < 5; n++) await gate.invoke({ does: 'exit 0' });
        expect(gate.getAllPids()).toEqual([Number(stdout)]);
        process.kill(Number(stdout));
      });
    });
  });
});
