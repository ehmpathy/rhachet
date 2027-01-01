import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { given, then, when } from 'test-fns';

const WORKFLOW_PATH = join(
  __dirname,
  '..',
  '..',
  '.github',
  'workflows',
  '.test.yml',
);

/**
 * .what = the index of every line that matches the pattern
 * .why = the proof reads the order of the steps, so it needs a line to point at
 */
const getAllLineIndexesOf = (input: {
  lines: string[];
  pattern: RegExp;
}): number[] => {
  const found: number[] = [];
  input.lines.forEach((line, index) => {
    if (input.pattern.test(line)) found.push(index);
  });
  return found;
};

describe('the test workflow locks dist/ before the integration shards (#980)', () => {
  given('[case1] the workflow of the repo', () => {
    const lines = readFileSync(WORKFLOW_PATH, 'utf8').split('\n');
    const [integrationIndex = -1] = getAllLineIndexesOf({
      lines,
      pattern: /npm run test:integration/,
    });
    const [lockIndex = -1] = getAllLineIndexesOf({
      lines,
      pattern: /- name: lock dist\//,
    });

    when('[t0] the step order of the integration job is read', () => {
      then('a lock step exists, and it runs before the first integration shard', () => {
        expect(integrationIndex).toBeGreaterThan(-1);
        expect(lockIndex).toBeGreaterThan(-1);
        expect(lockIndex).toBeLessThan(integrationIndex);
      });

      then('the lock step runs after the build and after prepare:rhachet', () => {
        const buildIndexes = getAllLineIndexesOf({
          lines,
          pattern: /run: npm run build$/,
        }).filter((index) => index < lockIndex);
        const prepareIndexes = getAllLineIndexesOf({
          lines,
          pattern: /run: npm run prepare:rhachet$/,
        }).filter((index) => index < lockIndex);
        expect(buildIndexes.length).toBeGreaterThan(0);
        expect(prepareIndexes.length).toBeGreaterThan(0);
        expect(Math.max(...buildIndexes)).toBeLessThan(lockIndex);
        expect(Math.max(...prepareIndexes)).toBeLessThan(lockIndex);
      });

      then('the lock removes write access, and fails the job if it did not take', () => {
        const stepLines = lines.slice(lockIndex, integrationIndex).join('\n');
        expect(stepLines).toContain('chmod -R a-w dist');
        expect(stepLines).toContain('test ! -w dist');
      });

      then('the job log teaches the fix before the shard runs', () => {
        const stepLines = lines.slice(lockIndex, integrationIndex).join('\n');
        expect(stepLines).toContain(
          'a test that writes it is the defect (#980)',
        );
      });
    });
  });
});
