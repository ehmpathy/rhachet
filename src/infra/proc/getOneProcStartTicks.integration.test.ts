import { genTempDir, given, then, when } from 'test-fns';

import { getOneProcStartTicks } from '@src/infra/proc/getOneProcStartTicks';

import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync } from 'node:fs';
import { join } from 'node:path';

const PAUSE = 30_000;

/** a process that sleeps till the test is done with it */
const withSleeper = async (
  input: { program: string },
  logic: (child: ChildProcess) => void,
): Promise<void> => {
  const child = spawn(input.program, [String(PAUSE / 1000)], {
    stdio: 'ignore',
    argv0: 'sleep',
  });
  await once(child, 'spawn');
  try {
    logic(child);
  } finally {
    child.kill('SIGKILL');
    await once(child, 'exit');
  }
};

describe('getOneProcStartTicks', () => {
  given('[case1] two processes, one after the other', () => {
    when('[t0] each is asked', () => {
      then('the later one has more ticks, and each keeps its own', async () => {
        await withSleeper({ program: 'sleep' }, (child) => {
          const ours = getOneProcStartTicks({ pid: process.pid });
          const later = getOneProcStartTicks({ pid: child.pid! });
          expect(ours).toBeGreaterThan(0);
          expect(later).toBeGreaterThan(ours!);
          expect(getOneProcStartTicks({ pid: child.pid! })).toEqual(later);
        });
      });
    });
  });

  given('[case2] a program with a `)` and spaces in its name', () => {
    when('[t0] it is asked', () => {
      then('its ticks are read past that name', async () => {
        const program = join(genTempDir({ slug: 'proc-ticks' }), 'a) S 1 (b');
        const sleep = execFileSync('which', ['sleep']).toString('utf8').trim();
        copyFileSync(sleep, program);
        await withSleeper({ program }, (child) => {
          expect(getOneProcStartTicks({ pid: child.pid! })).toBeGreaterThan(
            getOneProcStartTicks({ pid: process.pid })!,
          );
        });
      });
    });
  });

  given('[case3] a process that is gone', () => {
    when('[t0] it is asked', () => {
      then('there is none', async () => {
        const child = spawn('true', [], { stdio: 'ignore' });
        await once(child, 'exit');
        expect(getOneProcStartTicks({ pid: child.pid! })).toEqual(null);
      });
    });
  });
});
