import { given, then, useThen, when } from 'test-fns';

import { TEST_FIXTURE_DIRECTORY } from '@src/.test/directory';

import path from 'node:path';
import { performInIsolatedThread } from './performInIsolatedThread.invoke';

const EXAMPLE_REPO = path.join(TEST_FIXTURE_DIRECTORY, 'example.use.repo');

describe('performInIsolatedThread', () => {
  // observe stdout
  let stdoutObserved = '';
  const originalWrite = process.stdout.write;
  beforeAll(() => {
    (process.stdout.write as any) = (chunk: any, ...args: any[]) => {
      stdoutObserved += chunk.toString();
      return (originalWrite as any).call(process.stdout, chunk, ...args);
    };
  });
  afterAll(() => {
    (process.stdout.write as any) = originalWrite;
  });

  // the skill's file is looked up from the cwd
  const originalCwd = process.cwd();
  beforeAll(() => process.chdir(EXAMPLE_REPO));
  afterAll(() => process.chdir(originalCwd));

  given('[case1] a simple demo config', () => {
    const optsBase = {
      config: path.join(EXAMPLE_REPO, 'example.rhachet.use.ts'),
      skill: 'echo',
      role: 'echoer',
      input: '{"ask":"do it"}',
    };

    when('[t0] asked to perform a skill registered in the config', () => {
      const result = useThen('it exits 0', async () => {
        const outcome = await performInIsolatedThread({
          opts: { ...optsBase, attempt: 1 },
          peer: { attempts: 3 },
        });
        expect(outcome.code).toEqual(0);
        return outcome;
      });
      then('it names the attempt', async () => {
        expect(result.attempt).toEqual(1);
      });
      then('it should have logged with observable prefixes', async () => {
        expect(stdoutObserved).toContain('○ i1 ›');
        expect(stdoutObserved).toContain(
          '🔩 act rigid skill repo=echo/role=echoer/skill=echo attempt=1/3',
        );
      });
      then('the brain was given the input', async () => {
        expect(stdoutObserved).toContain('"echoed": "do it"');
      });
    });

    when(
      '[t1] asked to perform a skill registered in the config with 100 peer attempts',
      () => {
        then('it exits 0, with padded observable prefixes', async () => {
          const outcome = await performInIsolatedThread({
            opts: { ...optsBase, attempt: 1 },
            peer: { attempts: 100 },
          });
          expect(outcome.code).toEqual(0);
          expect(stdoutObserved).toContain('○ i001 ›');
        });
      },
    );

    when(
      '[t2] asked to perform a skill registered in the config on attempt number 3',
      () => {
        then('it exits 0, with its own prefix', async () => {
          const outcome = await performInIsolatedThread({
            opts: { ...optsBase, attempt: 3 },
            peer: { attempts: 3 },
          });
          expect(outcome.code).toEqual(0);
          expect(stdoutObserved).toContain('○ i3 ›');
        });
      },
    );

    when('[t3] asked to perform a skill the role does not have', () => {
      then('it exits 1, never 0', async () => {
        const outcome = await performInIsolatedThread({
          opts: { ...optsBase, skill: 'notreal', attempt: 1 },
          peer: { attempts: 1 },
        });
        expect(outcome.code).toEqual(1);
      });
    });
  });
});
