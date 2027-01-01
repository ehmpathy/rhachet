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
  CASES_SOUND.forEach((thisCase) =>
    test(thisCase.description, async () => {
      const { roles, fault } = await getRead(thisCase.actors);
      expect(fault).toBeNull();
      expect(roles?.flatMap((ref) => [`${ref.repo}/${ref.role}`])).toEqual(
        thisCase.roles,
      );
    }),
  );

  CASES_FAULT.forEach((thisCase) =>
    test(`a fault, and never an empty list: ${thisCase.description}`, async () => {
      const { roles, fault } = await getRead(thisCase.actors);
      expect(roles).toBeNull();
      expect(fault).toMatchObject({
        answer: 'unread',
        file: '.agent/actors.yml',
        owner: 'here',
      });
      expect(
        `${fault?.file}:${fault?.line ?? '-'} · ${fault?.what}\nmeanwhile: ${fault?.binds}`,
      ).toMatchSnapshot();
    }),
  );

  test('a fault of a package it takes an actor from names that package’s file', async () => {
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
    const { fault } = await getAllRolesOfTree({ refs: REFS }, context);
    expect(fault?.file).toEqual(
      'node_modules/rhachet-roles-surfschool/rhachet.repo.yml',
    );
    expect(fault?.what).toMatchSnapshot();
  });

  test('a file the disk won’t give is named, with why', async () => {
    const { context } = genSampleRepoWithMechs({
      slug: 'roles-of-tree',
      files: { actors: asActors('surfschool/surfer') },
    });
    chmodSync(join(context.gitroot, '.agent/actors.yml'), 0o000);
    const { roles, fault } = await getAllRolesOfTree({ refs: REFS }, context);
    expect(roles).toBeNull();
    expect(fault?.file).toEqual('.agent/actors.yml');
    expect(fault?.what).toContain('EACCES');
  });
});
