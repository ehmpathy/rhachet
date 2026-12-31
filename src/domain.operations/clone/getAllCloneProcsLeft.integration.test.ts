import { given, then, useBeforeAll, when } from 'test-fns';

import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { getAllCloneProcsLeft } from './getAllCloneProcsLeft';

/** a stand-in for a clone: a shell with its serial, one child of its own, and what its shell calls left behind */
const genClone = async (input: { serial: string }) => {
  const clone = spawn(
    '/bin/sh',
    [
      '-c',
      [
        'sleep 301 & echo "own $!"',
        '(sh -c "sleep 302 & sleep 303; :" >/dev/null 2>&1 & echo "left $!")',
        '(RHACHET_CLONE_HOST_DETACHED=1 sleep 304 >/dev/null 2>&1 & echo "host $!")',
        'echo ready',
        'read -r _',
      ].join('\n'),
    ],
    {
      stdio: ['pipe', 'pipe', 'ignore'],
      env: { PATH: process.env.PATH, [CLONE_ENV_KEYS.serial]: input.serial },
    },
  );
  let said = '';
  while (!said.includes('ready')) {
    const [chunk]: unknown[] = await once(clone.stdout, 'data');
    said += String(chunk);
  }
  const pidOf = (word: string): number =>
    Number(new RegExp(`^${word} (\\d+)$`, 'm').exec(said)?.[1]);
  return { pid: clone.pid ?? 0, pidOf, clone };
};

describe('getAllCloneProcsLeft', () => {
  const serial = `test-${process.pid}`;

  given('[case1] a clone whose shell left a family of processes alive', () => {
    const scene = useBeforeAll(() => genClone({ serial }));
    const getAll = () => getAllCloneProcsLeft({ serial, pid: scene.pid });
    afterAll(() => {
      // as an eldest is ended, those below it are the eldest
      for (let left = getAll(); left.length > 0; left = getAll())
        for (const { pid } of left) process.kill(pid, 'SIGKILL');
      for (const word of ['own', 'host']) process.kill(scene.pidOf(word));
      scene.clone.kill();
    });

    when('[t0] it is asked for', () => {
      then('the eldest alone is named, with its command', () => {
        const found = getAllCloneProcsLeft({
          serial,
          pid: scene.pidOf('own'),
        });
        expect(found).toEqual([
          {
            pid: scene.pidOf('left'),
            startTicks: expect.any(Number),
            command: 'sh -c sleep 302 & sleep 303; :',
          },
        ]);
      });
      then('it is left alive', () => {
        expect(process.kill(scene.pidOf('left'), 0)).toEqual(true);
      });
    });

    when('[t1] it is asked from a process that is in no such clone', () => {
      then('none is named, since none can be told apart', () => {
        expect(getAllCloneProcsLeft({ serial, pid: process.pid })).toEqual([]);
      });
    });

    when('[t2] another clone asks', () => {
      then('none of these is its own', () => {
        expect(
          getAllCloneProcsLeft({ serial: 'another', pid: scene.pid }),
        ).toEqual([]);
      });
    });
  });
});
