import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleRepoWithMechs } from '@src/.test/assets/genSampleRepoWithMechs';

import { isMechDeclaredInRepo } from './isMechDeclaredInRepo';

type Repo = ReturnType<typeof genSampleRepoWithMechs>;

const SOUND = ['budget: { time: { wall: PT5S } }'];

const TEST_CASES: {
  description: string;
  files: Parameters<typeof genSampleRepoWithMechs>[0]['files'];
  edit?: (repo: Repo) => void;
  expect: boolean;
}[] = [
  { description: 'no file at all: no', files: {}, expect: false },
  {
    description: "a package's role has one: yes",
    files: { package: SOUND },
    expect: true,
  },
  {
    description: 'a role of its own has one: yes',
    files: { own: SOUND },
    expect: true,
  },
  { description: 'a mod alone: yes', files: { mod: SOUND }, expect: true },
  {
    description: "the repo's own budget alone: yes",
    files: { repo: SOUND },
    expect: true,
  },
  {
    description: 'its one file won’t parse: yes',
    files: { own: ['skills: [ {'] },
    expect: true,
  },
  {
    description: 'its one file is behind a link that leads nowhere: yes',
    files: { package: SOUND },
    edit: (repo) => repo.put('package', null),
    expect: true,
  },
];

describe('isMechDeclaredInRepo', () => {
  TEST_CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      const repo = useBeforeAll(async () => {
        const made = genSampleRepoWithMechs({
          slug: 'mech-declared',
          files: thisCase.files,
        });
        thisCase.edit?.(made);
        return { gitroot: made.gitroot };
      });

      when('[t0] it is asked', () => {
        then(`it says ${thisCase.expect ? 'yes' : 'no'}`, () => {
          expect(isMechDeclaredInRepo(repo)).toEqual(thisCase.expect);
        });
      });
    }),
  );
});
