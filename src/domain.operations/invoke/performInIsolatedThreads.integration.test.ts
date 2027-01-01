import { genArtifactGitFile } from 'rhachet-artifact-git';
import { given, then, when } from 'test-fns';

import { TEST_FIXTURE_DIRECTORY } from '@src/.test/directory';

import path from 'node:path';
import { performInIsolatedThreads } from './performInIsolatedThreads';

const EXAMPLE_REPO = path.join(TEST_FIXTURE_DIRECTORY, 'example.use.repo');

describe('performInIsolatedThreads', () => {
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

  // it sets the exit code of the process it runs in; a case that fails on purpose must not fail jest
  const exitCodeBefore = process.exitCode;
  afterEach(() => {
    process.exitCode = exitCodeBefore;
  });

  given('[case1] a skill with no output asked for', () => {
    const optsBase = {
      config: path.join(EXAMPLE_REPO, 'example.rhachet.use.ts'),
      role: 'echoer',
      skill: 'echo',
      ask: 'do it',
    };

    when('[t0] asked to perform it 3 times', () => {
      then('each attempt succeeds, with its own prefix', async () => {
        await performInIsolatedThreads({ opts: { ...optsBase, attempts: 3 } });
        expect(process.exitCode).toEqual(0);
        expect(stdoutObserved).toContain('○ i1 ›');
        expect(stdoutObserved).toContain('○ i2 ›');
        expect(stdoutObserved).toContain('○ i3 ›');
      });
    });

    when('[t1] asked to perform a skill the role does not have', () => {
      then('it is told as failed, by exit code', async () => {
        await performInIsolatedThreads({
          opts: { ...optsBase, skill: 'notreal', attempts: 1 },
        });
        expect(process.exitCode).toEqual(1);
      });
    });
  });

  given('[case2] a skill with an output asked for', () => {
    const opts = {
      config: path.join(EXAMPLE_REPO, 'example.rhachet.use.ts'),
      output:
        TEST_FIXTURE_DIRECTORY +
        `/example.use.repo/.temp/performInIsolatedThreads/${Date.now()}.demo.md`,
      role: 'echoer',
      skill: 'echo',
      attempts: 3,
      ask: 'do it',
    };

    when('[t0] asked to perform it 3 times', () => {
      then('each attempt writes a file of its own', async () => {
        await performInIsolatedThreads({ opts });
        for (const attempt of [1, 2, 3]) {
          const artifact = genArtifactGitFile({
            uri: opts.output.replace(/\.md$/, `.i${attempt}.md`),
          });
          expect((await artifact.get())?.content).toEqual(opts.ask);
        }
      });
    });
  });
});
