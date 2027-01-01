import {
  genSampleRepoWithMechs,
  SAMPLE_MECH_FILES,
} from '@src/.test/assets/genSampleRepoWithMechs';

import { mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { getAllMechManifestsOfRepo } from './getAllMechManifestsOfRepo';
import { getAllMechModsOfRepo } from './getAllMechModsOfRepo';
import { getAllRoleRefsWithDir } from './getAllRoleRefsWithDir';

type Repo = ReturnType<typeof genSampleRepoWithMechs>;
type Files = Parameters<typeof genSampleRepoWithMechs>[0]['files'];

const SOUND = ['budget: { time: { wall: PT5S } }'];
const SLIP = ['budget: { per: [ {'];

/** the status of the package's role, by the word it goes by and the why of each fault */
const getSurfer = (repo: Repo) => {
  const { roles, faults } = getAllMechManifestsOfRepo(repo);
  const found = roles.find(({ ref }) => ref.role === 'surfer');
  if (!found) throw new Error('the sample role was not found');
  const { status } = found;
  const files =
    status.word === 'read' || status.word === 'unread'
      ? [status.own, status.mod].flatMap((one) => (one ? [one] : []))
      : [];
  return {
    word: status.word,
    files: files.flatMap((one) => [one.file]),
    faults: [...files.flatMap((one) => one.faults), ...faults],
  };
};

const CASES: {
  description: string;
  files: Files;
  edit?: (repo: Repo) => void;
  expect: { word: string; files: string[]; owners: string[] };
}[] = [
  {
    description: 'its file alone: read',
    files: { package: SOUND },
    expect: { word: 'read', files: [SAMPLE_MECH_FILES.link], owners: [] },
  },
  {
    description: 'its file, and a mod: read, both',
    files: { package: SOUND, mod: SOUND },
    expect: {
      word: 'read',
      files: [SAMPLE_MECH_FILES.link, SAMPLE_MECH_FILES.mod],
      owners: [],
    },
  },
  {
    description: 'a mod alone: read',
    files: { mod: SOUND },
    expect: { word: 'read', files: [SAMPLE_MECH_FILES.mod], owners: [] },
  },
  {
    description: 'neither: none',
    files: {},
    expect: { word: 'none', files: [], owners: [] },
  },
  {
    description:
      "its package's file has a slip: unread, and it is the package's",
    files: { package: SLIP },
    expect: {
      word: 'unread',
      files: [SAMPLE_MECH_FILES.link],
      owners: ['package'],
    },
  },
  {
    description: 'its mod has a slip: unread, and it is ours',
    files: { package: SOUND, mod: SLIP },
    expect: {
      word: 'unread',
      files: [SAMPLE_MECH_FILES.link, SAMPLE_MECH_FILES.mod],
      owners: ['here'],
    },
  },
  {
    description: 'its link leads nowhere, and its package names a file: unread',
    files: { package: SOUND },
    edit: (repo) => repo.put('package', null),
    expect: {
      word: 'unread',
      files: [SAMPLE_MECH_FILES.link],
      owners: ['here'],
    },
  },
  {
    description: 'its link leads nowhere, and its package names none: none',
    files: { package: SOUND },
    edit: (repo) => {
      repo.put('package', null);
      repo.put('packageManifest', ['roles:', '  - slug: surfer']);
    },
    expect: { word: 'none', files: [], owners: [] },
  },
  {
    description: 'it has no link, and its package names a file: unread',
    files: { package: SOUND },
    edit: (repo) => repo.put('link', null),
    expect: {
      word: 'unread',
      files: [SAMPLE_MECH_FILES.link],
      owners: ['here'],
    },
  },
  {
    description: 'its package is not installed, and is asked for: unread',
    files: { package: SOUND },
    edit: (repo) =>
      rmSync(join(repo.gitroot, 'node_modules'), { recursive: true }),
    expect: {
      word: 'unread',
      files: [SAMPLE_MECH_FILES.link],
      owners: ['here'],
    },
  },
  {
    description: 'a new version of its package has no such role: gone',
    files: { package: SOUND, mod: SOUND },
    edit: (repo) => repo.put('packageManifest', ['roles:', '  - slug: diver']),
    expect: { word: 'gone', files: [], owners: [] },
  },
  {
    description: 'a dir where its file goes: unread, and ours to take out',
    files: {},
    edit: (repo) => mkdirSync(join(repo.gitroot, SAMPLE_MECH_FILES.link)),
    expect: {
      word: 'unread',
      files: [SAMPLE_MECH_FILES.link],
      owners: ['here'],
    },
  },
];

const LINES_OF_DIVE = ['budget: { time: { wall: PT1S } }'];

/** a second package, with a role of the same slug */
const putPeerOfOneSlug = (repo: Repo): void => {
  mkdirSync(join(repo.gitroot, '.agent', 'repo=diveschool', 'role=surfer'), {
    recursive: true,
  });
};

const CASES_OF_MODS: {
  description: string;
  files: Files;
  edit?: (repo: Repo) => void;
  expect: { over: string[]; faults: number };
}[] = [
  {
    description:
      'one linked role of its slug, and no `boot.yml`: over that one',
    files: { mod: LINES_OF_DIVE },
    expect: { over: ['surfschool'], faults: 0 },
  },
  {
    description: 'two of its slug, and no `of:`: over none, and told',
    files: { mod: LINES_OF_DIVE },
    edit: putPeerOfOneSlug,
    expect: { over: [], faults: 1 },
  },
  {
    description: 'two of its slug, and an `of:`: over the one it names',
    files: {
      mod: LINES_OF_DIVE,
      modBoot: ['of: diveschool/surfer@1.0.0'],
    },
    edit: putPeerOfOneSlug,
    expect: { over: ['diveschool'], faults: 0 },
  },
  {
    description: 'an `of:` that no role here fits: over none, and told',
    files: {
      mod: LINES_OF_DIVE,
      modBoot: ['of: reefschool/surfer@1.0.0'],
    },
    expect: { over: [], faults: 1 },
  },
  {
    description:
      "a `boot.yml` that won't parse, and one role of its slug: that one",
    files: { mod: LINES_OF_DIVE, modBoot: ['of: [ {'] },
    expect: { over: ['surfschool'], faults: 0 },
  },
  {
    description: 'no linked role of its slug: over none, and told',
    files: { mod: LINES_OF_DIVE },
    edit: (repo) =>
      rmSync(join(repo.gitroot, '.agent', 'repo=surfschool'), {
        recursive: true,
      }),
    expect: { over: [], faults: 1 },
  },
];

const genCase = (thisCase: {
  files: Files;
  edit?: (repo: Repo) => void;
}): Repo => {
  const repo = genSampleRepoWithMechs({
    slug: 'mech-status',
    files: thisCase.files,
  });
  thisCase.edit?.(repo);
  return repo;
};

const getMods = ({ gitroot }: Repo) =>
  getAllMechModsOfRepo({ gitroot, refs: getAllRoleRefsWithDir({ gitroot }) });

describe('getAllMechManifestsOfRepo', () => {
  CASES.forEach((thisCase) =>
    test(`a package's role: ${thisCase.description}`, () => {
      const read = getSurfer(genCase(thisCase));
      expect({
        word: read.word,
        files: read.files,
        owners: read.faults.flatMap((fault) => [fault.owner]),
      }).toEqual(thisCase.expect);
    }),
  );

  CASES_OF_MODS.forEach((thisCase) =>
    test(`a mod: ${thisCase.description}`, () => {
      const { mods, faults } = getMods(genCase(thisCase));
      expect({
        over: mods.flatMap((mod) => [mod.ref.repo]),
        faults: faults.length,
      }).toEqual(thisCase.expect);
    }),
  );

  test('each fault as its reader gets it, with one cure', () => {
    const told = [
      ...CASES.flatMap((thisCase) => [
        { thisCase, faults: getSurfer(genCase(thisCase)).faults },
      ]),
      ...CASES_OF_MODS.flatMap((thisCase) => [
        { thisCase, faults: getMods(genCase(thisCase)).faults },
      ]),
    ];
    const words = told.flatMap(({ thisCase, faults }) =>
      faults.flatMap((fault) => [
        `${thisCase.description}\n  ${fault.file}:${fault.line ?? '-'} · ${fault.what}\n  meanwhile: ${fault.binds}`,
      ]),
    );
    expect(words).toHaveLength(9);
    expect(words.join('\n\n')).toMatchSnapshot();
  });

  test("this repo's own role: with no `boot.yml` it counts, and is never gone", () => {
    const repo = genCase({ files: { own: SOUND } });
    const wordOf = () =>
      getAllMechManifestsOfRepo(repo).roles.find(
        ({ ref }) => ref.repo === '.this',
      )?.status.word;
    expect(wordOf()).toEqual('read');
    repo.put('own', null);
    expect(wordOf()).toEqual('none');
  });

  test("this repo's own role whose file is a link that leads nowhere: unread", () => {
    const repo = genCase({ files: {} });
    symlinkSync('gone.yml', join(repo.gitroot, SAMPLE_MECH_FILES.own));
    const [first] = getAllMechManifestsOfRepo(repo).roles;
    expect(first?.ref).toEqual({ repo: '.this', role: 'any' });
    expect(first?.status.word).toEqual('unread');
  });

  test("the repo's own file: read, none, and cut short", () => {
    const repo = genCase({ files: { repo: SOUND } });
    expect(getAllMechManifestsOfRepo(repo).repo?.lost).toEqual('none');
    repo.put('repo', SLIP);
    expect(getAllMechManifestsOfRepo(repo).repo?.lost).toEqual('whole');
    repo.put('repo', null);
    expect(getAllMechManifestsOfRepo(repo).repo).toBeNull();
  });
});
