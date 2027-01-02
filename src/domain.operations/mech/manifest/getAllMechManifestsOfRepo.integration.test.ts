import { MalfunctionError } from 'helpful-errors';
import { given, then, useBeforeAll, when } from 'test-fns';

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
  if (!found)
    throw new MalfunctionError('the sample role was not found', {
      roles: roles.flatMap(({ ref }) => [ref]),
    });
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
  CASES.forEach((thisCase, index) =>
    given(
      `[case${index + 1}] a package's role: ${thisCase.description}`,
      () => {
        const read = useBeforeAll(async () => getSurfer(genCase(thisCase)));

        when('[t0] its manifests are read', () => {
          then(
            'its word, its files, and its faults are as the case says',
            () => {
              expect({
                word: read.word,
                files: read.files,
                owners: read.faults.flatMap((fault) => [fault.owner]),
              }).toEqual(thisCase.expect);
            },
          );
        });
      },
    ),
  );

  CASES_OF_MODS.forEach((thisCase, index) =>
    given(`[case${index + 20}] a mod: ${thisCase.description}`, () => {
      const read = useBeforeAll(async () => getMods(genCase(thisCase)));

      when('[t0] its mods are read', () => {
        then(
          'what they are over, and their faults, are as the case says',
          () => {
            expect({
              over: read.mods.flatMap((mod) => [mod.ref.repo]),
              faults: read.faults.length,
            }).toEqual(thisCase.expect);
          },
        );
      });
    }),
  );

  given('[case40] each case above', () => {
    const words = useBeforeAll(async () => {
      const told = [
        ...CASES.flatMap((thisCase) => [
          { thisCase, faults: getSurfer(genCase(thisCase)).faults },
        ]),
        ...CASES_OF_MODS.flatMap((thisCase) => [
          { thisCase, faults: getMods(genCase(thisCase)).faults },
        ]),
      ];
      return {
        lines: told.flatMap(({ thisCase, faults }) =>
          faults.flatMap((fault) => [
            `${thisCase.description}\n  ${fault.file}:${fault.line ?? '-'} · ${fault.what}\n  meanwhile: ${fault.binds ?? 'as its last version decides'}`,
          ]),
        ),
      };
    });

    when('[t0] each fault is told', () => {
      then('each is as its reader gets it, with one cure', () => {
        expect(words.lines).toHaveLength(9);
        expect(words.lines.join('\n\n')).toMatchSnapshot();
      });
    });
  });

  given("[case41] this repo's own role, with a file", () => {
    const repo = useBeforeAll(async () => genCase({ files: { own: SOUND } }));
    const wordOf = () =>
      getAllMechManifestsOfRepo(repo).roles.find(
        ({ ref }) => ref.repo === '.this',
      )?.status.word;

    when('[t0] it is read', () => {
      then('with no `boot.yml` it counts, and is read', () => {
        expect(wordOf()).toEqual('read');
      });
    });

    when('[t1] its file is taken out', () => {
      beforeAll(() => repo.put('own', null));

      then('it is never gone: it is none', () => {
        expect(wordOf()).toEqual('none');
      });
    });
  });

  given(
    "[case42] this repo's own role whose file is a link that leads nowhere",
    () => {
      const first = useBeforeAll(async () => {
        const repo = genCase({ files: {} });
        symlinkSync('gone.yml', join(repo.gitroot, SAMPLE_MECH_FILES.own));
        return { first: getAllMechManifestsOfRepo(repo).roles[0] };
      });

      when('[t0] it is read', () => {
        then('the role is this repo, any, and unread', () => {
          expect(first.first?.ref).toEqual({ repo: '.this', role: 'any' });
          expect(first.first?.status.word).toEqual('unread');
        });
      });
    },
  );

  given("[case43] the repo's own file, sound", () => {
    const repo = useBeforeAll(async () => genCase({ files: { repo: SOUND } }));

    when('[t0] it is read', () => {
      then('none of it is lost', () => {
        expect(getAllMechManifestsOfRepo(repo).repo?.lost).toEqual('none');
      });
    });

    when('[t1] it is cut short', () => {
      beforeAll(() => repo.put('repo', SLIP));

      then('the whole of it is lost', () => {
        expect(getAllMechManifestsOfRepo(repo).repo?.lost).toEqual('whole');
      });
    });

    when('[t2] it is taken out', () => {
      beforeAll(() => repo.put('repo', null));

      then('there is none', () => {
        expect(getAllMechManifestsOfRepo(repo).repo).toBeNull();
      });
    });
  });
});
