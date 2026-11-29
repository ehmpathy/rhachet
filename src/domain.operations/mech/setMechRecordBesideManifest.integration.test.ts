import { genTempDir, given, then, when } from 'test-fns';

import { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';

import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setMechRecordBesideManifest } from './setMechRecordBesideManifest';

const DIR = '.agent/repo=ehmpathy/role=mechanic/inits/claude.hooks';

const RULE = new HookDispatchRule({
  event: 'PreToolUse',
  matcher: 'Write',
  timeoutSeconds: 10,
  author: 'repo=ehmpathy/role=mechanic',
  kind: 'shell',
  path: `${DIR}/forbid-planmode.sh`,
  frame: '',
  args: [],
  command: `bash ${DIR}/forbid-planmode.sh`,
  when: 'before',
});

const genRepoWithMechFile = (input: { slug: string }): string => {
  const repoPath = genTempDir({ slug: input.slug });
  const roleDir = join(repoPath, '.agent/repo=ehmpathy/role=mechanic');
  mkdirSync(roleDir, { recursive: true });
  writeFileSync(
    join(roleDir, 'mech.yml'),
    [
      'hook:',
      '  forbid-planmode:',
      '    on: onTool EnterPlanMode',
      `    run: bash ${DIR}/forbid-planmode.sh`,
      '    cost:',
      '      pute:',
      '        cpu: 32',
    ].join('\n'),
  );
  mkdirSync(join(repoPath, '.claude'), { recursive: true });
  return repoPath;
};

describe('setMechRecordBesideManifest', () => {
  given('[case1] a repo whose role declares a mech.yml', () => {
    when('[t0] the record is written twice', () => {
      then(
        'each write lands a new file whole, never a rewrite in place',
        () => {
          const repoPath = genRepoWithMechFile({ slug: 'mech-record-atomic' });
          const manifestPath = join(
            repoPath,
            '.claude/hooks.dispatch.manifest',
          );
          const first = setMechRecordBesideManifest({
            manifestPath,
            rules: [RULE],
            repoPath,
          });
          const inodeFirst = statSync(first.recordPath).ino;
          const second = setMechRecordBesideManifest({
            manifestPath,
            rules: [RULE],
            repoPath,
          });
          expect(first.written).toEqual(true);
          expect(second.written).toEqual(false);

          // a rename swaps a new inode in; a truncate and fill keeps the old one
          expect(statSync(second.recordPath).ino).not.toEqual(inodeFirst);
        },
      );
    });
  });

  given('[case2] a repo whose roles declare no mech.yml', () => {
    when('[t0] the record is written', () => {
      then('no record is left beside the manifest', () => {
        const repoPath = genTempDir({ slug: 'mech-record-none' });
        mkdirSync(join(repoPath, '.claude'), { recursive: true });
        const result = setMechRecordBesideManifest({
          manifestPath: join(repoPath, '.claude/hooks.dispatch.manifest'),
          rules: [RULE],
          repoPath,
        });
        expect(result.written).toEqual(false);
        expect(existsSync(result.recordPath)).toEqual(false);
      });
    });
  });
});
