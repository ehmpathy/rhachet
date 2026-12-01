import { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';

import { asMechFileOfYamlText } from './asMechFileOfYamlText';
import { asMechRecordText, MECH_RECORD_HEAD } from './asMechRecordText';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

const DIR = '.agent/repo=ehmpathy/role=mechanic/inits/claude.hooks';

const genMechFile = (input: {
  repoSlug: string;
  roleSlug: string;
  text: string;
}): MechFileOfRole => {
  const path = `.agent/repo=${input.repoSlug}/role=${input.roleSlug}/mech.yml`;
  return {
    repoSlug: input.repoSlug,
    roleSlug: input.roleSlug,
    path,
    file: asMechFileOfYamlText({ path, text: input.text }),
  };
};

const genRule = (input: { author: string; file: string }): HookDispatchRule =>
  new HookDispatchRule({
    event: 'PreToolUse',
    matcher: 'Write',
    timeoutSeconds: 10,
    author: input.author,
    kind: 'shell',
    path: input.file,
    frame: '',
    args: [],
    command: `bash ${input.file}`,
    when: 'before',
  });

describe('asMechRecordText', () => {
  const mechanic = genMechFile({
    repoSlug: 'ehmpathy',
    roleSlug: 'mechanic',
    text: [
      'hook:',
      '  forbid-planmode:',
      '    on: onTool EnterPlanMode',
      `    run: bash ${DIR}/forbid-planmode.sh`,
      "    deny: 'EnterPlanMode is forbidden'",
      '    safety: true',
      '    cost:',
      '      pute:',
      '        cpu: 32',
      '      time:',
      '        wall: 36',
      '  forbid-shouted-readme:',
      "    fits: '[A-Z]+\\.md'",
    ].join('\n'),
  });

  test('no rule whose role has a mech.yml writes no record', () => {
    expect(
      asMechRecordText({
        rules: [
          genRule({ author: 'repo=bhrain/role=driver', file: 'x/drive.sh' }),
        ],
        mechFiles: [mechanic],
      }),
    ).toBeNull();
  });

  test('each rule that binds a line gets one entry; a source line names each mech.yml', () => {
    const text = asMechRecordText({
      rules: [
        genRule({
          author: 'repo=ehmpathy/role=mechanic',
          file: `${DIR}/forbid-planmode.sh`,
        }),
        genRule({
          author: 'repo=ehmpathy/role=mechanic',
          file: `${DIR}/forbid-shouted-readme.sh`,
        }),
        genRule({
          author: 'repo=ehmpathy/role=mechanic',
          file: `${DIR}/unpriced.sh`,
        }),
      ],
      mechFiles: [mechanic],
    })!;
    const lines = text.split('\n');
    expect(lines[0]).toEqual(MECH_RECORD_HEAD);
    expect(lines[1]).toEqual(`#@source\x1f${mechanic.path}`);
    expect(lines[2]!.split('\x1f')).toEqual([
      'repo=ehmpathy/role=mechanic',
      `bash ${DIR}/forbid-planmode.sh`,
      'forbid-planmode',
      '',
      'EnterPlanMode is forbidden',
      '1',
      '32',
      '36',
      mechanic.path,
      '3',
      '3600',
    ]);
    expect(lines[3]!.split('\x1f').slice(2, 6)).toEqual([
      'forbid-shouted-readme',
      '[A-Z]+\\.md',
      '',
      '0',
    ]);
    expect(lines).toHaveLength(5); // the unpriced rule binds no line; the text ends in a newline
  });

  test('a mod line wins over the package line of its name, and the mod file is a source', () => {
    const mod = genMechFile({
      repoSlug: '.mods',
      roleSlug: 'mechanic',
      text: ['hook:', '  forbid-shouted-readme:', "    fits: 'MOD'"].join('\n'),
    });
    const text = asMechRecordText({
      rules: [
        genRule({
          author: 'repo=ehmpathy/role=mechanic',
          file: `${DIR}/forbid-shouted-readme.sh`,
        }),
      ],
      mechFiles: [mod, mechanic],
    })!;
    const lines = text.split('\n');
    expect(lines.slice(1, 3)).toEqual([
      `#@source\x1f${mod.path}`,
      `#@source\x1f${mechanic.path}`,
    ]);
    expect(lines[3]!.split('\x1f')[3]).toEqual('MOD');
    expect(lines[3]!.split('\x1f')[8]).toEqual(mod.path);
  });
});
