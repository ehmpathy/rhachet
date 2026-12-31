import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { BrainHook } from '@src/domain.objects/BrainHook';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneHookDispatchRuleOfBrainHook } from './getOneHookDispatchRuleOfBrainHook';

/**
 * .what = each call of a repo's own files, to the file that rhx itself would run
 * .why = a run flag in any form (`--role=x`, `-rx`) is read here by the reader rhx has, so the file is
 *   never one that rhx would skip; what rhx refuses runs as declared (`foreign`), refusal and all
 */
describe('getOneHookDispatchRuleOfBrainHook (with a real skill file)', () => {
  given('[case1] a repo with the bash skill `guard`', () => {
    const scene = useBeforeAll(async () => {
      const repoPath = genTempDir({ slug: 'dispatch-rule-run-flags' });
      mkdirSync(join(repoPath, '.agent/repo=test/role=tester/skills'), {
        recursive: true,
      });
      writeFileSync(
        join(repoPath, '.agent/repo=test/role=tester/skills/guard.sh'),
        '#!/usr/bin/env bash\necho guard\n',
      );
      mkdirSync(join(repoPath, '.agent/repo=test/role=tester/inits'));
      writeFileSync(
        join(repoPath, '.agent/repo=test/role=tester/inits/setup.sh'),
        '#!/usr/bin/env bash\necho setup\n',
      );
      return { repoPath };
    });

    const ruleOf = (command: string) =>
      getOneHookDispatchRuleOfBrainHook({
        hook: new BrainHook({
          author: 'repo=test/role=tester',
          event: 'onTool',
          command,
          timeout: 'PT5S',
          filter: { what: 'Bash' },
        }),
        repoPath: scene.repoPath,
      });

    const CASES = [
      {
        description: 'a skill call with its own flags resolves to the file',
        command: './node_modules/.bin/rhx guard --mode hook',
        expected: 'rhx-skill',
      },
      {
        description:
          'a skill arg with `=` that names no run flag resolves to the file',
        command: './node_modules/.bin/rhx guard --mode=hook',
        expected: 'rhx-skill',
      },
      {
        description: 'the role, said after the skill, is looked in as rhx does',
        command: './node_modules/.bin/rhx guard --role=tester',
        expected: 'rhx-skill',
      },
      {
        description: 'another role, said after the skill, has no such file',
        command: './node_modules/.bin/rhx guard --role=other',
        expected: 'foreign',
      },
      {
        description: "a short flag after the skill is the skill's own",
        command: './node_modules/.bin/rhx guard -rtester',
        expected: 'rhx-skill',
      },
      {
        description: 'the repo, said after the skill of a rhachet run',
        command:
          './node_modules/.bin/rhachet run --skill guard --mode hook --repo=test',
        expected: 'rhx-skill',
      },
      {
        description: 'a flag that rhx refuses for a skill',
        command: './node_modules/.bin/rhachet run --attempts 3 --skill guard',
        expected: 'foreign',
      },
      {
        description: 'an init is found as rhx finds it',
        command:
          './node_modules/.bin/rhachet run --repo test --role tester --init setup',
        expected: 'rhx-init',
      },
    ] as const;

    CASES.map((thisCase, index) =>
      when(`[t${index}] ${thisCase.description}`, () => {
        then(`the rule kind is ${thisCase.expected}`, () => {
          expect(ruleOf(thisCase.command).kind).toEqual(thisCase.expected);
        });
      }),
    );

    when('[t9] an arg has quotes', () => {
      then('the file gets it as a terminal would hand it over', () => {
        const rule = ruleOf(`rhx guard --say 'two  words' --none ""`);
        expect(rule.kind).toEqual('rhx-skill');
        expect(rule.args).toEqual([
          '--skill',
          'guard',
          '--say',
          'two  words',
          '--none',
          '',
        ]);
      });
    });

    when('[t10] its address is asked for', () => {
      const BASE = 'shell://repo=test/role=tester';

      then("a skill's call has none: its frame says which skill", () => {
        expect(ruleOf('rhx guard').shell).toBeNull();
        expect(ruleOf('rhx guard').frame).toContain(
          'repo=test/role=tester/skill=guard',
        );
      });

      then('nor has a call of a skill that no role has', () => {
        expect(ruleOf('rhx gaurd').shell).toBeNull();
      });

      then(
        'a plain command of a file of its role is known by that file',
        () => {
          const command =
            'bash .agent/repo=test/role=tester/inits/setup.sh --go';
          expect(ruleOf(command).kind).toEqual('shell');
          expect(ruleOf(command).shell).toEqual(`${BASE}/file=inits/setup.sh`);
        },
      );

      then('an init is known by its file, whichever way it is reached', () => {
        expect(
          ruleOf('rhachet run --repo test --role tester --init setup').shell,
        ).toEqual(`${BASE}/file=inits/setup.sh`);
      });

      then('any other is known by its text', () => {
        expect(ruleOf('cat x | wc -l').shell).toMatch(
          /^shell:\/\/repo=test\/role=tester\/call=[0-9a-f]{8}$/,
        );
      });
    });
  });
});
