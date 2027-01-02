import { asRepoMechManifestOfYaml } from '@src/domain.operations/mech/manifest/asRepoMechManifestOfYaml';
import { asRoleMechManifestOfYaml } from '@src/domain.operations/mech/manifest/asRoleMechManifestOfYaml';

import { asMechDiskLimitFaults } from './asMechDiskLimitFaults';

type Used = Parameters<typeof asMechDiskLimitFaults>[0]['used'];

const SURFER = { repo: 'surfschool', role: 'surfer' };
const DIVER = { repo: 'surfschool', role: 'diver' };
const REPO_SUM = "budget: { sum: { iron: { disk: { size: 'GiB 1' } } } }";
const REPO_MAX = "budget: { iron: { disk: { size: 'GiB 1' } } }";
const REPO_TRIGG = [
  'triggs:',
  '  cron:',
  '    - source: cron://PT1H',
  "      budget: { iron: { disk: { size: 'GiB 1' } } }",
].join('\n');

const CASES: {
  description: string;
  of: 'repo' | 'surfer';
  text: string;
  used: Used;
  line: number | null;
}[] = [
  {
    description: 'a repo sum, and no skill with a disk key',
    of: 'repo',
    text: REPO_SUM,
    used: [],
    line: 1,
  },
  {
    description: 'a repo sum, and a skill of any role with either key',
    of: 'repo',
    text: REPO_SUM,
    used: [{ ref: DIVER, key: 'iron.disk.rate' }],
    line: null,
  },
  {
    description: 'a repo maximum, and a skill with the other key alone',
    of: 'repo',
    text: REPO_MAX,
    used: [{ ref: SURFER, key: 'iron.disk.rate' }],
    line: 1,
  },
  {
    description: 'a repo maximum, and a skill with that key',
    of: 'repo',
    text: REPO_MAX,
    used: [{ ref: SURFER, key: 'iron.disk.size' }],
    line: null,
  },
  {
    description: "a role's sum, and the key is a peer role's alone",
    of: 'surfer',
    text: REPO_SUM,
    used: [{ ref: DIVER, key: 'iron.disk.size' }],
    line: 1,
  },
  {
    description: "a role's sum, and the key is its own",
    of: 'surfer',
    text: REPO_SUM,
    used: [{ ref: SURFER, key: 'iron.disk.size' }],
    line: null,
  },
  {
    description: "a trigg's disk limit, and no skill with that key",
    of: 'repo',
    text: REPO_TRIGG,
    used: [],
    line: 4,
  },
  {
    description: "a skill's own disk key is no limit",
    of: 'surfer',
    text: "skills: { a: { budget: { iron: { disk: { size: 'GiB 1' } } } } }",
    used: [],
    line: null,
  },
  {
    description: 'a sum of any other key',
    of: 'repo',
    text: "budget: { sum: { iron: { ram: { size: 'GiB 1' } } } }",
    used: [],
    line: null,
  },
];

const getFaults = (thisCase: (typeof CASES)[number]) => {
  const { places, faults } =
    thisCase.of === 'repo'
      ? asRepoMechManifestOfYaml({ text: thisCase.text, file: 'repo.yml' })
      : asRoleMechManifestOfYaml({
          text: thisCase.text,
          file: 'role.yml',
          owner: 'here',
          by: 'role',
        });
  expect(faults).toEqual([]);
  return asMechDiskLimitFaults({
    files: [{ ref: thisCase.of === 'repo' ? null : SURFER, places }],
    used: thisCase.used,
    unkept: [],
  });
};

describe('asMechDiskLimitFaults', () => {
  CASES.forEach((thisCase) =>
    test(`${thisCase.line === null ? 'sound' : 'limits none'}: ${thisCase.description}`, () => {
      const lines = getFaults(thisCase).flatMap((fault) => [fault.line]);
      expect(lines).toEqual(thisCase.line === null ? [] : [thisCase.line]);
    }),
  );

  test.each([
    { owner: 'package' as const, by: SURFER, count: 0 },
    { owner: 'here' as const, by: SURFER, count: 1 },
    { owner: 'package' as const, by: DIVER, count: 1 },
  ])('a sum of $owner, void since this repo made a skill of $by.role a keeper: $count faults', ({
    owner,
    by,
    count,
  }) => {
    const { places } = asRoleMechManifestOfYaml({
      text: REPO_SUM,
      file: 'role.yml',
      owner,
      by: 'role',
    });
    const faults = asMechDiskLimitFaults({
      files: [{ ref: SURFER, places }],
      used: [],
      unkept: [{ ref: by, key: 'iron.disk.size' }],
    });
    expect(faults).toHaveLength(count);
  });

  test('each fault as its author reads it', () => {
    const words = CASES.flatMap(getFaults).flatMap((fault) => [
      `${fault.answer} · ${fault.file}:${fault.line} · ${fault.place}\n  ${fault.what}\n  meanwhile: ${fault.binds}`,
    ]);
    expect(words).toHaveLength(4);
    expect(words.join('\n\n')).toMatchSnapshot();
  });
});
