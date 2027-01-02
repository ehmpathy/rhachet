import type { MechFileRead } from '@src/domain.objects/mech/MechFileRead';
import type { RepoMechManifest } from '@src/domain.objects/mech/RepoMechManifest';
import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';

import { asMechFileLost } from './asMechFileLost';
import { asRepoMechFileKept } from './asRepoMechFileKept';
import { asRepoMechManifestOfYaml } from './asRepoMechManifestOfYaml';
import { asRoleMechFileKept } from './asRoleMechFileKept';
import { asRoleMechManifestOfYaml } from './asRoleMechManifestOfYaml';

const FILE = 'mech.yml';

const asRoleRead = (lines: string[]): MechFileRead<RoleMechManifest> => {
  const text = lines.join('\n');
  const read = asRoleMechManifestOfYaml({
    text,
    file: FILE,
    owner: 'here',
    by: 'role',
  });
  return { file: FILE, text, ...read, lost: asMechFileLost(read) };
};
const asRepoRead = (lines: string[]): MechFileRead<RepoMechManifest> => {
  const text = lines.join('\n');
  const read = asRepoMechManifestOfYaml({ text, file: FILE });
  return { file: FILE, text, ...read, lost: asMechFileLost(read) };
};

const HOOK = (what: string, invoke: string): string[] => [
  '    - source: hook://brain.onTool',
  `      filter: { what: ${what}, when: before }`,
  `      invoke: ${invoke}`,
];
const LAST = [
  'budget: { time: { wall: PT5S } }',
  'skills:',
  '  db: { keeper: { reason: it is shared } }',
  '  wax: { budget: { time: { wall: PT1S } } }',
  'triggs:',
  '  hook:',
  ...HOOK('Bash', 'rhx guard'),
  ...HOOK('Write', 'rhx lint'),
];
const last = asRoleRead(LAST).manifest;

describe('asRoleMechFileKept', () => {
  test('hidden by naught: what it says now, alone', () => {
    const now = asRoleRead(['skills: { wax: { budget: {} } }']);
    expect(now.lost).toEqual('none');
    expect(asRoleMechFileKept({ now, last }).manifest).toEqual(now.manifest);
  });

  test('hidden whole: all that it last had, with no place', () => {
    const now = asRoleRead(['skills: [ {']);
    expect(now.lost).toEqual('whole');
    expect(asRoleMechFileKept({ now, last })).toEqual({
      manifest: last,
      places: {},
    });
  });

  test('hidden, and it was never whole here: what is sound in it', () => {
    const now = asRoleRead(['skills: [ {']);
    expect(asRoleMechFileKept({ now, last: null }).manifest).toEqual({});
  });

  test('one trigg with a slip: the one before stays, its peer is anew', () => {
    const now = asRoleRead([
      ...LAST.slice(0, 6),
      '    - source: hook://brain.onTool',
      '      filter: { what: Bash, when: befor }',
      '      invoke: rhx guard',
      ...HOOK('Edit', 'rhx lint'),
    ]);
    expect(now.lost).toEqual('part');
    const { hook } = asRoleMechFileKept({ now, last }).manifest.triggs ?? {};
    expect(hook).toHaveLength(2);
    expect(hook?.[0]).toMatchObject({
      invoke: 'rhx lint',
      filter: { what: 'Edit' },
    });
    expect(hook?.[1]).toEqual(last.triggs?.hook?.[0]);
  });

  test('a `keeper` with a slip: it is one still, and its new budget binds', () => {
    const now = asRoleRead([
      'skills:',
      '  db: { keeper: yes, budget: { time: { wall: PT2S } } }',
    ]);
    expect(now.lost).toEqual('part');
    const { skills } = asRoleMechFileKept({ now, last }).manifest;
    expect(skills?.db).toEqual({
      keeper: { reason: 'it is shared' },
      budget: { time: { wall: 'PT2S' } },
    });

    // one it shows no more may be the one in the slip
    expect(skills?.wax).toEqual(last.skills?.wax);
  });
});

describe('asRepoMechFileKept', () => {
  const lastOfRepo = asRepoRead([
    'budget: { time: { wall: PT5S } }',
    'triggs:',
    '  hook:',
    '    - source: hook://brain.onTool',
    '      budget: { time: { wall: PT1S } }',
    '  cron:',
    '    - source: cron://PT1H',
    '      forbid: { reason: it naps }',
  ]).manifest;

  test('hidden whole: each limit and each ban as it was', () => {
    const now = asRepoRead(['budget: { time: {']);
    expect(asRepoMechFileKept({ now, last: lastOfRepo }).manifest).toEqual(
      lastOfRepo,
    );
  });

  test('a ban with a slip: it bans still, and a new limit binds', () => {
    const now = asRepoRead([
      'budget: { time: { wall: PT9S } }',
      'triggs:',
      '  hook:',
      '    - source: hook://brain.onTool',
      '      budget: { time: { wall: PT2S } }',
      '  cron:',
      '    - source: cron://PT1H',
      '      forbid: { why: it naps }',
    ]);
    expect(now.lost).toEqual('part');
    const { manifest } = asRepoMechFileKept({ now, last: lastOfRepo });
    expect(manifest.budget).toEqual(now.manifest.budget);
    expect(manifest.triggs?.hook).toEqual(now.manifest.triggs?.hook);
    expect(manifest.triggs?.cron).toEqual(lastOfRepo.triggs?.cron);
  });

  test('hidden by naught: what it took out is gone', () => {
    const now = asRepoRead(['']);
    expect(asRepoMechFileKept({ now, last: lastOfRepo }).manifest).toEqual({});
  });
});
