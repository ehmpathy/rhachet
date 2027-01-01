import { asIsoTimeStamp, toMilliseconds } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechGate,
  HELLO,
  type MechGateAsk,
  WAX,
} from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import { getAllMechInvocationsInTheWay } from '@src/domain.operations/mech/invocation/getAllMechInvocationsInTheWay';

import { once } from 'node:events';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

const HOOK = 'hook://brain.onStop';
const SOCK = 'sock://github.events';

const useGateWith = (slug: string, own: string[]): Gate => {
  const gate = useBeforeAll(() => genSampleMechGate({ slug, files: { own } }));
  afterAll(() => gate.teardown());
  return gate;
};

/** `say.hello` may be there this many times at once, per trigg */
const widthOf = (count: number): string[] => [
  'skills:',
  `  say.hello: { budget: { proc: { width: 'TASK ${count}' } } }`,
];

/** start one that is there till it is told to end, and come back once it is at work */
const startOne = async (gate: Gate, ask: Partial<MechGateAsk> = {}) => {
  // by name: the file of an earlier one may go meanwhile, as it is settled
  const before = gate.getAllFiles();
  const one = gate.start({ does: 'sleep 60', ...ask });
  await getUntilSo(() =>
    gate.getAllFiles().some((name) => !before.includes(name)),
  );
  return {
    end: async () => {
      one.gate.kill('SIGTERM');
      return one.said;
    },
    ...one,
  };
};

describe('mech.gate, how many at once', () => {
  given('[case1] a skill that may be there once', () => {
    const gate = useGateWith('width-one', widthOf(1));

    when('[t0] a second one is called while the first is there', () => {
      then('it is refused, and naught of it ran', async () => {
        const first = await startOne(gate);
        const said = await gate.invoke({ does: 'echo ran' });
        expect(said).toMatchObject({
          exit: 2,
          stdout: '',
          verdicts: ['refused skill-full'],
        });
        await first.end();
      });
      then('one on another trigg has a lane of its own', async () => {
        const first = await startOne(gate);
        const said = await gate.invoke({
          does: 'exit 0',
          trigg: 'cron://PT1H',
        });
        expect(said.verdicts).toEqual(['began', 'ended']);
        await first.end();
      });
      then('one of another skill is let in', async () => {
        const first = await startOne(gate);
        const said = await gate.invoke({ does: 'exit 0', skill: WAX });
        expect(said.verdicts).toEqual(['began', 'ended']);
        await first.end();
      });
    });

    when('[t1] the first has ended, or is on its way out', () => {
      then('its place is free', async () => {
        for (const turn of [1, 2, 3])
          expect(await gate.invoke({ does: `echo ${turn}` })).toMatchObject({
            verdicts: ['began', 'ended'],
          });
      });
      then('one that takes its time to end has no place', async () => {
        const first = await startOne(gate, {
          does: 'trap "sleep 1; exit 0" TERM; echo up; while :; do sleep 0.05; done',
        });
        await new Promise((done) => setTimeout(done, 100));
        first.gate.kill('SIGTERM');
        await new Promise((done) => setTimeout(done, 100));
        expect(await gate.invoke({ does: 'exit 0' })).toMatchObject({
          verdicts: ['began', 'ended'],
        });
        expect((await first.said).verdicts).toEqual([
          'began',
          'cancelled interrupted',
        ]);
      });
    });

    when('[t2] the gate of the first is killed', () => {
      then('its place is free, and what it left is ended', async () => {
        const first = await startOne(gate);
        // a signal is only sent by then, and a busy box may end it later
        first.gate.kill('SIGKILL');
        await once(first.gate, 'exit');
        expect(await gate.invoke({ does: 'exit 0' })).toMatchObject({
          verdicts: ['began', 'ended'],
        });
        await first.said;
        expect(gate.getAllPids()).toEqual([]);
      });
    });

    when('[t3] a hook finds it full', () => {
      then('it waits, and begins as the place frees', async () => {
        const first = await startOne(gate, { trigg: HOOK, does: 'sleep 0.5' });
        const said = await gate.invoke({ trigg: HOOK, does: 'exit 0' });
        expect(said.verdicts).toEqual(['began', 'ended']);
        expect(toMilliseconds(said.wall)).toBeLessThan(1500);
        expect((await first.said).verdicts).toEqual(['began', 'ended']);
      });
      then('it is refused once it has waited 2 s', async () => {
        const first = await startOne(gate, { trigg: HOOK });
        const said = await gate.invoke({ trigg: HOOK, does: 'echo ran' });
        expect(said).toMatchObject({
          exit: 2,
          verdicts: ['refused skill-full'],
        });
        expect(toMilliseconds(said.wall)).toBeGreaterThanOrEqual(1950);
        expect(toMilliseconds(said.wall)).toBeLessThan(3000);
        await first.end();
      });
      then('it waits no longer than its event has left', async () => {
        const first = await startOne(gate, { trigg: HOOK });
        const said = await gate.invoke({
          trigg: HOOK,
          does: 'echo ran',
          flags: ['--within', '0.3'],
        });
        expect(said.verdicts).toEqual(['refused skill-full']);
        expect(toMilliseconds(said.wall)).toBeLessThan(1200);
        await first.end();
      });
      then('it ends with its invoker as it waits', async () => {
        const first = await startOne(gate, { trigg: HOOK });
        const { gate: second, said } = gate.start({
          trigg: HOOK,
          does: 'echo ran',
        });
        await new Promise((done) => setTimeout(done, 200));
        second.kill('SIGTERM');
        expect(await said).toMatchObject({ exit: 2, stdout: '' });
        expect(toMilliseconds((await said).wall)).toBeLessThan(1500);
        await first.end();
      });
    });
  });

  given('[case2] a skill that may be there twice', () => {
    const gate = useGateWith('width-two', widthOf(2));

    when('[t0] seven hooks come at once', () => {
      then('each has its turn, and never three at a time', async () => {
        const all = await Promise.all(
          Array.from({ length: 7 }, () =>
            gate.invoke({
              trigg: HOOK,
              does: 'cd "$RHACHET_MECH_DIR"; mkdir -p at; touch at/$$; ls at | wc -l; sleep 0.1; rm at/$$',
            }),
          ),
        );
        for (const said of all) {
          expect(said.verdicts).toEqual(['began', 'ended']);
          expect(Number(said.stdout)).toBeLessThanOrEqual(2);
        }
      });
    });
    when('[t1] ten calls race for the two places', () => {
      then('two have them, and eight are told so', async () => {
        const all = await Promise.all(
          Array.from({ length: 10 }, () => gate.invoke({ does: 'sleep 3' })),
        );
        const words = all.flatMap((said) => [said.verdicts.join(', ')]).sort();
        expect(words).toEqual([
          ...Array.from({ length: 2 }, () => 'began, ended'),
          ...Array.from({ length: 8 }, () => 'refused skill-full'),
        ]);
      });
    });
  });

  given('[case3] a width that is set, or lowered, as some are there', () => {
    const gate = useBeforeAll(() =>
      genSampleMechGate({ slug: 'width-late', files: {} }),
    );
    afterAll(() => gate.teardown());

    when('[t0] three were there before it', () => {
      then('they count, though none of them took a place', async () => {
        const all = [
          await startOne(gate),
          await startOne(gate),
          await startOne(gate),
        ];
        gate.repo.put('own', widthOf(3));
        await gate.compile();
        expect((await gate.invoke({ does: 'exit 0' })).verdicts).toEqual([
          'refused skill-full',
        ]);
        await all[0]?.end();
        const fourth = await startOne(gate);
        expect((await gate.invoke({ does: 'exit 0' })).verdicts).toEqual([
          'refused skill-full',
        ]);

        // a hook of that skill has a lane of its own, so none of these is in its way
        expect(
          (await gate.invoke({ does: 'exit 0', trigg: HOOK })).verdicts,
        ).toEqual(['began', 'ended']);
        for (const one of [...all.slice(1), fourth]) await one.end();
      });
    });
  });

  given('[case4] a role that may have one root task', () => {
    const gate = useGateWith('width-sum', [
      "budget: { sum: { proc: { width: 'TASK 1' } } }",
    ]);

    when('[t0] one is there', () => {
      then('one more of that role is refused, on any trigg', async () => {
        const first = await startOne(gate);
        for (const trigg of ['call', 'cron://PT1H'])
          expect(
            (await gate.invoke({ does: 'exit 0', trigg })).verdicts,
          ).toEqual(['refused role-full']);
        expect(
          (await gate.invoke({ does: 'exit 0', skill: WAX })).verdicts,
        ).toEqual(['began', 'ended']);
        await first.end();
      });
      then('a skill that it calls is part of its task', async () => {
        const nested = `'${gate.gate}' start --tree '${gate.repo.gitroot}' --skill '${HELLO}' --trigg call --invoke - --words -- echo below`;
        const said = await gate.invoke({ does: nested });
        expect(said).toMatchObject({
          stdout: 'below\n',
          verdicts: ['began', 'ended'],
        });
      });
    });
  });

  given('[case5] an event that finds no room', () => {
    const gate = useGateWith('width-event', widthOf(1));
    const event = {
      trigg: SOCK,
      flags: ['--trigg8', '5c1f09aa'],
    };

    when('[t0] one of its lane is there', () => {
      then(
        'it is refused at once, and asked for again as that ends',
        async () => {
          const first = await startOne(gate, event);
          const askedBefore = gate.getAsked().length;
          const said = await gate.invoke({ ...event, does: 'echo ran' });
          expect(said.verdicts).toEqual(['refused skill-full']);
          const [whose = ''] = readdirSync(
            join(gate.runtimeOfTree, 'places'),
          ).filter((name) => name.includes('sock'));
          expect(
            readdirSync(join(gate.runtimeOfTree, 'places', whose, 'wanted')),
          ).toEqual(['5c1f09aa']);
          expect(gate.getAsked().slice(askedBefore)).toEqual([]);

          await first.end();
          expect(gate.getAsked().slice(askedBefore)).toEqual([
            'mech settle',
            'awake\trepo=.this/role=any/skill=say.hello/trigg=sock%253A%252F%252Fgithub.events',
          ]);
        },
      );
    });
  });

  given('[case6] the room that a wake asks for', () => {
    const gate = useGateWith('width-room', widthOf(3));
    const roomOf = (trigg: string) =>
      gate.getRoom({ skill: HELLO, trigg, role: '.this/any' });

    when('[t0] some are there', () => {
      then(
        'it is what may begin still, and `-` where none is set',
        async () => {
          expect(roomOf('call')).toEqual({ repo: '-', role: '-', skill: '3' });
          const all = [await startOne(gate), await startOne(gate)];
          expect(roomOf('call')).toEqual({ repo: '-', role: '-', skill: '1' });
          expect(roomOf(SOCK)).toEqual({ repo: '-', role: '-', skill: '3' });
          for (const one of all) await one.end();
          expect(roomOf('call')).toEqual({ repo: '-', role: '-', skill: '3' });
        },
      );
    });
  });

  given('[case7] who is told to have the room that one did not find', () => {
    const gate = useGateWith('width-in-the-way', [
      "budget: { sum: { proc: { width: 'TASK 4' } } }",
      ...widthOf(3),
    ]);
    const getAllInTheWay = (input: {
      trigg: string;
      cause: 'skill-full' | 'role-full' | 'repo-full' | 'role-spent';
    }) => {
      const { trigg, cause } = input;
      const outcome: MechInvocationOutcome =
        cause === 'role-spent'
          ? { watch: 'watched', how: 'cancelled', cause, spentBy: 'peers' }
          : { watch: 'watched', how: 'refused', cause };
      return getAllMechInvocationsInTheWay(
        {
          of: { skill: HELLO, trigg, places: [] },
          slug: null,
          outcome,
          now: asIsoTimeStamp(new Date()),
        },
        { runtime: gate.runtimeOfTree },
      ).flatMap((one) => [one.trigg]);
    };

    when('[t0] one on a cron is there, and a call that calls its peer', () => {
      then('each width names as many as the gate counts there', async () => {
        const ofCron = await startOne(gate, { trigg: 'cron://PT1H' });
        const nested = `'${gate.gate}' start --tree '${gate.repo.gitroot}' --skill '${HELLO}' --trigg call --invoke - --words -- sleep 60`;
        const ofCall = await startOne(gate, { does: nested });
        await getUntilSo(() => gate.getAllFiles().length === 3);

        // two calls of the skill's three, and the cron's is in a lane of its own
        expect(
          gate.getRoom({ skill: HELLO, trigg: 'call', role: '.this/any' }),
        ).toEqual({ repo: '-', role: '2', skill: '1' });
        expect(getAllInTheWay({ trigg: 'call', cause: 'skill-full' })).toEqual([
          'call',
          'call',
        ]);
        expect(
          getAllInTheWay({ trigg: 'cron://PT1H', cause: 'skill-full' }),
        ).toEqual(['cron://PT1H']);

        // two tasks of the role's four: what the call called is part of its own
        for (const cause of ['role-full', 'repo-full'] as const)
          expect(getAllInTheWay({ trigg: 'call', cause })).toEqual([
            'cron://PT1H',
            'call',
          ]);

        // and a sum that is spent has all three in it
        expect(
          getAllInTheWay({ trigg: 'call', cause: 'role-spent' }),
        ).toHaveLength(3);
        for (const one of [ofCall, ofCron]) await one.end();
      });
    });
  });
});
