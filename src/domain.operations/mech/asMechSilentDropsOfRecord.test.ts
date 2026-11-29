import { genSampleRoleWithHooks } from '@src/.test/assets/genSampleRoleWithHooks';

import { asMechFileOfYamlText } from './asMechFileOfYamlText';
import { MECH_RECORD_HEAD } from './asMechRecordText';
import { asMechSilentDropsOfRecord } from './asMechSilentDropsOfRecord';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

const MECHANIC = 'repo=ehmpathy/role=mechanic';
const FAST = 'bash .agent/repo=.mods/role=mechanic/inits/x.fast.sh';
const PATH = '.agent/repo=.mods/role=mechanic/mech.yml';

const genMods = (text: string): MechFileOfRole[] => [
  {
    repoSlug: '.mods',
    roleSlug: 'mechanic',
    path: PATH,
    file: asMechFileOfYamlText({ path: PATH, text }),
  },
];
const record = [
  MECH_RECORD_HEAD,
  `#@source\x1f${PATH}`,
  [MECHANIC, FAST, 'x.fast', '', '', '0', '4', '', PATH].join('\x1f'),
  '',
].join('\n');
const roleWith = (commands: string[]) =>
  genSampleRoleWithHooks({
    repo: 'ehmpathy',
    slug: 'mechanic',
    onBrain: {
      onTool: commands.map((command) => ({ command, timeout: 'PT5S' })),
    },
  });

describe('asMechSilentDropsOfRecord', () => {
  test('a removed own-hook line, with no drop line and no hook that runs its file, is a silent drop', () => {
    expect(
      asMechSilentDropsOfRecord({
        recordText: record,
        roles: [roleWith([])],
        mechFiles: genMods('hook: {}'),
      }),
    ).toEqual([{ author: MECHANIC, command: FAST, lineName: 'x.fast' }]);
  });

  test('a hook its role still runs is no drop', () => {
    expect(
      asMechSilentDropsOfRecord({
        recordText: record,
        roles: [roleWith([FAST])],
        mechFiles: genMods('hook: {}'),
      }),
    ).toEqual([]);
  });

  test('a line that still stands is no drop', () => {
    expect(
      asMechSilentDropsOfRecord({
        recordText: record,
        roles: [roleWith([])],
        mechFiles: genMods(
          ['hook:', '  x.fast:', '    status: planned'].join('\n'),
        ),
      }),
    ).toEqual([]);
  });

  test('a drop line that names the hook accounts for it', () => {
    expect(
      asMechSilentDropsOfRecord({
        recordText: record,
        roles: [roleWith([])],
        mechFiles: genMods(
          [
            'hook:',
            '  x.fast-gone:',
            '    drop: true',
            '    why: retired',
            '    front: ' + FAST,
          ].join('\n'),
        ),
      }),
    ).toEqual([]);
  });

  test('no prior record, or a role no longer linked, has naught to drop', () => {
    expect(
      asMechSilentDropsOfRecord({
        recordText: null,
        roles: [roleWith([])],
        mechFiles: [],
      }),
    ).toEqual([]);
    expect(
      asMechSilentDropsOfRecord({
        recordText: record,
        roles: [],
        mechFiles: [],
      }),
    ).toEqual([]);
  });
});
