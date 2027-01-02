import { given, then, useBeforeAll, useThen, when } from 'test-fns';

import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { getAllMechNoticesOfProcsLeft } from './getAllMechNoticesOfProcsLeft';

const LONG = `echo ${'x'.repeat(300)}`;

describe('getAllMechNoticesOfProcsLeft', () => {
  given('[case1] a clone whose shell left two processes alive', () => {
    const clone = `test-left-${process.pid}`;
    const pidWas = Object.getOwnPropertyDescriptor(process, 'pid');
    const scene = useBeforeAll(async () => {
      const shell = spawn(
        '/bin/sh',
        [
          '-c',
          [
            '(sleep 304 >/dev/null 2>&1 & echo "short $!")',
            `(sh -c "sleep 305; ${LONG}" >/dev/null 2>&1 & echo "long $!")`,
            'echo ready',
            'read -r _',
          ].join('\n'),
        ],
        {
          stdio: ['pipe', 'pipe', 'ignore'],
          env: { PATH: process.env.PATH, [CLONE_ENV_KEYS.serial]: clone },
        },
      );
      let said = '';
      while (!said.includes('ready')) {
        const [chunk]: unknown[] = await once(shell.stdout, 'data');
        said += String(chunk);
      }
      const pidOf = (word: string): number =>
        Number(new RegExp(`^${word} (\\d+)$`, 'm').exec(said)?.[1]);

      // the reader looks from its own process, which in this test stands in no clone
      Object.defineProperty(process, 'pid', { ...pidWas, value: shell.pid });
      const look = { clone, moment: 'turn-first', platform: 'linux' } as const;
      await getUntilSo(() => getAllMechNoticesOfProcsLeft(look).length === 2);
      return { shell, short: pidOf('short'), long: pidOf('long'), look };
    });
    afterAll(() => {
      if (pidWas) Object.defineProperty(process, 'pid', pidWas);
      scene.shell.kill();
      for (const pid of [scene.short, scene.long]) process.kill(pid, 'SIGKILL');
    });
    when('[t0] it stops', () => {
      // one walk of the process table names both, and a second says whether a name stays the same
      const stopped = useThen('it stops', async () => {
        const [first, second] = [
          getAllMechNoticesOfProcsLeft(scene.look),
          getAllMechNoticesOfProcsLeft(scene.look),
        ];
        const findOf = (notices: typeof first, pid: number) =>
          notices.find(({ about }) => about.startsWith(`${pid} `));
        return {
          short: findOf(first, scene.short),
          long: findOf(first, scene.long),
          again: findOf(second, scene.short),
        };
      });
      then('the person is told of each, and of how to end it', () => {
        const fact = stopped.short;
        expect(fact).toMatchObject({
          whose: { kind: 'clone', clone },
          to: 'person',
          files: [],
        });
        expect(fact?.said).toEqual({
          kind: 'node',
          node: {
            text: 'sleep 304',
            below: [
              `if it is not to be there, end it with kill ${scene.short}`,
            ],
          },
        });
      });
      then('a long command is cut', () => {
        const said = JSON.stringify(stopped.long?.said);
        expect(said).toMatch(/"text":"sh -c sleep 305; echo x+…"/);
        expect(said).not.toContain('x'.repeat(200));
      });
      then('it is told apart by its pid and its start, each time', () => {
        const about = stopped.short?.about;
        expect(about).toMatch(/^\d+ \d+$/);
        expect(stopped.again?.about).toEqual(about);
      });
    });
    when('[t1] it boots, or no one knows who it is, or it is no linux', () => {
      then('no word is said', () => {
        for (const of of [
          { moment: 'boot' },
          { clone: null },
          { platform: 'darwin' },
        ] as const)
          expect(
            getAllMechNoticesOfProcsLeft({ ...scene.look, ...of }),
          ).toEqual([]);
      });
    });
  });
});
