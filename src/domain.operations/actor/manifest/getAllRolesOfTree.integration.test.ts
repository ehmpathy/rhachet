import { ConstraintError } from 'helpful-errors';
import { given, then, useThen, when } from 'test-fns';

import { genSampleRepoWithMechs } from '@src/.test/assets/genSampleRepoWithMechs';

import { chmodSync } from 'node:fs';
import { join } from 'node:path';
import { getAllRolesOfTree } from './getAllRolesOfTree';

const REFS = [
  { repo: '.this', role: 'any' },
  { repo: 'surfschool', role: 'surfer' },
  { repo: 'surfschool', role: 'diver' },
  { repo: 'reefschool', role: 'diver' },
];
const asActors = (roles: string): string[] => [
  "ambient: '@crew'",
  'actor:',
  '  - slug: crew',
  '    brain: claude',
  `    roles: [${roles}]`,
];

const CASES_SOUND: {
  description: string;
  actors: string[] | null;
  roles: string[];
}[] = [
  {
    description: 'no `actors.yml`: each role that has a dir',
    actors: null,
    roles: [
      '.this/any',
      'surfschool/surfer',
      'surfschool/diver',
      'reefschool/diver',
    ],
  },
  {
    description: 'its ambient actor: those it declares alone',
    actors: asActors('surfschool/surfer'),
    roles: ['surfschool/surfer'],
  },
  {
    description: 'one it declares has no dir here: it counts',
    actors: asActors('surfschool/surfer, waveschool/paddler'),
    roles: ['surfschool/surfer', 'waveschool/paddler'],
  },
  {
    description: 'a bare slug that one role has: that role',
    actors: asActors('surfer'),
    roles: ['surfschool/surfer'],
  },
  {
    description: 'a bare slug that two have, and one that none has: left out',
    actors: asActors('surfer, diver, ghost'),
    roles: ['surfschool/surfer'],
  },
];

const CASES_FAULT: { description: string; actors: string[] }[] = [
  { description: "it won't parse", actors: ['ambient: [ {'] },
  {
    description: 'its ambient actor is not declared',
    actors: ["ambient: '@ghost'", 'actor: []'],
  },
  {
    description: 'it takes an actor of a package that is not installed',
    actors: asActors("'@waveschool/crew'"),
  },
];

const getRead = (actors: string[] | null) => {
  const { context } = genSampleRepoWithMechs({
    slug: 'roles-of-tree',
    files: actors ? { actors } : {},
  });
  return getAllRolesOfTree({ refs: REFS }, context);
};

describe('getAllRolesOfTree', () => {
  CASES_SOUND.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      when('[t0] the roles are read', () => {
        const read = useThen('it reads', async () => getRead(thisCase.actors));

        then('it is each role that the case says, and no fault', () => {
          expect(read.fault).toBeNull();
          expect(
            read.roles?.flatMap((ref) => [`${ref.repo}/${ref.role}`]),
          ).toEqual(thisCase.roles);
        });
      });
    }),
  );

  CASES_FAULT.forEach((thisCase, index) =>
    given(
      `[case${CASES_SOUND.length + index + 1}] a fault, and never an empty list: ${thisCase.description}`,
      () => {
        when('[t0] the roles are read', () => {
          const read = useThen('it reads', async () =>
            getRead(thisCase.actors),
          );

          then('it is the fault of `.agent/actors.yml`, and no roles', () => {
            expect(read.roles).toBeNull();
            expect(read.fault).toMatchObject({
              answer: 'unread',
              file: '.agent/actors.yml',
              owner: 'here',
            });
          });

          then('it says what is wrong, and what binds meanwhile', () => {
            expect(
              `${read.fault?.file}:${read.fault?.line ?? '-'} · ${read.fault?.what}\nmeanwhile: ${read.fault?.binds}`,
            ).toMatchSnapshot();
          });
        });
      },
    ),
  );

  given('[case9] an actor of a package whose own manifest is unsound', () => {
    when('[t0] the roles are read', () => {
      const read = useThen('it reads', async () => {
        const { context } = genSampleRepoWithMechs({
          slug: 'roles-of-tree',
          files: {
            actors: asActors("'@surfschool/crew'"),
            packageManifest: [
              'slug: surfschool',
              'readme: readme.md',
              'roles:',
              '  - slug: surfer',
              '    readme: dist/surfer/readme.md',
              '    briefs: { dirs: dist/surfer/briefs }',
              '    skills: { dirs: dist/surfer/skills }',
              'actors: 7',
            ],
          },
        });
        return getAllRolesOfTree({ refs: REFS }, context);
      });

      then('it names the file of that package', () => {
        expect(read.fault?.file).toEqual(
          'node_modules/rhachet-roles-surfschool/rhachet.repo.yml',
        );
        expect(read.fault?.what).toMatchSnapshot();
      });

      then('it is the package to mend, and no one here', () => {
        expect(read.fault?.owner).toEqual('package');
      });
    });
  });

  given('[case10] an `actors.yml` that the disk will not give', () => {
    when('[t0] the roles are read', () => {
      const read = useThen('it reads', async () => {
        const { context } = genSampleRepoWithMechs({
          slug: 'roles-of-tree',
          files: { actors: asActors('surfschool/surfer') },
        });
        // a root process reads through any mode, so this case cannot observe EACCES as root
        if (process.getuid?.() === 0)
          throw new ConstraintError('this case needs a non-root user', {
            hint: 'run the suite as a non-root user, as ci does',
          });
        chmodSync(join(context.gitroot, '.agent/actors.yml'), 0o000);
        return getAllRolesOfTree({ refs: REFS }, context);
      });

      then('the file is named, with why', () => {
        expect(read.roles).toBeNull();
        expect(read.fault?.file).toEqual('.agent/actors.yml');
        expect(read.fault?.what).toContain('EACCES');
        expect(read.fault?.owner).toEqual('here');
      });

      then('it says what is wrong, and what binds meanwhile', () => {
        // the path of the temp tree is masked, as it is of each run
        const what = (read.fault?.what ?? '').replace(
          /\/[^\s'"]*\/\.agent\/actors\.yml/g,
          '<tree>/.agent/actors.yml',
        );
        expect(
          `${read.fault?.file}:${read.fault?.line ?? '-'} · ${what}\nmeanwhile: ${read.fault?.binds}`,
        ).toMatchSnapshot();
      });
    });
  });
});
