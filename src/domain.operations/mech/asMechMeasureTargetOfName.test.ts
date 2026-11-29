import { given, then } from 'test-fns';

import { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';

import { asMechFileOfYamlText } from './asMechFileOfYamlText';
import { asMechMeasureTargetOfName } from './asMechMeasureTargetOfName';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

const MECHANIC: MechFileOfRole = ((): MechFileOfRole => {
  const path = '.agent/repo=ehmpathy/role=mechanic/mech.yml';
  return {
    repoSlug: 'ehmpathy',
    roleSlug: 'mechanic',
    path,
    file: asMechFileOfYamlText({
      path,
      text: [
        'hook:',
        '  guard:',
        '    on: onTool Bash',
        '    run: bash x/guard.sh',
        '  spare:',
        '    on: onTool Edit',
        '    run: bash x/spare.sh',
      ].join('\n'),
    }),
  };
})();

/**
 * .what = one shell rule of the mechanic on one event
 */
const genRule = (input: { event: string; command: string }): HookDispatchRule =>
  new HookDispatchRule({
    event: input.event,
    matcher: 'Bash',
    timeoutSeconds: 10,
    author: 'repo=ehmpathy/role=mechanic',
    kind: 'shell',
    path: '',
    frame: '',
    args: [],
    command: input.command,
    when: 'before',
  });

const RULES = [
  genRule({ event: 'PreToolUse', command: 'bash x/guard.sh' }),
  genRule({ event: 'PostToolUse', command: 'bash x/guard.sh' }),
  genRule({ event: 'PreToolUse', command: 'bash x/unpriced.sh' }),
];

describe('asMechMeasureTargetOfName', () => {
  given('[case1] a line name a manifest wires on two events', () => {
    const found = asMechMeasureTargetOfName({
      name: 'guard',
      rules: RULES,
      mechFiles: [MECHANIC],
    });

    then('it casts to the full key, with both rules and its mech.yml', () => {
      expect(found.target?.key).toEqual('ehmpathy.mechanic.guard');
      expect(found.target?.lineName).toEqual('guard');
      expect(found.target?.mechFile.path).toEqual(MECHANIC.path);
      expect(found.target?.rules.map((rule) => rule.event)).toEqual([
        'PreToolUse',
        'PostToolUse',
      ]);
    });
  });

  given('[case2] the full key', () => {
    then('it finds the same target', () => {
      expect(
        asMechMeasureTargetOfName({
          name: 'ehmpathy.mechanic.guard',
          rules: RULES,
          mechFiles: [MECHANIC],
        }).target?.key,
      ).toEqual('ehmpathy.mechanic.guard');
    });
  });

  given('[case3] a line no manifest rule wires', () => {
    const found = asMechMeasureTargetOfName({
      name: 'spare',
      rules: RULES,
      mechFiles: [MECHANIC],
    });

    then('no target, and the nearest wired keys', () => {
      expect(found.target).toBeNull();
      expect('nearest' in found && found.nearest).toEqual([
        'ehmpathy.mechanic.guard',
      ]);
    });
  });
});
