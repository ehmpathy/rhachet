import { genTempDir, given, then, when } from 'test-fns';

import {
  genSampleRegistryOfPackage,
  genSampleRoleOfPackage,
} from '@src/.test/assets/genSampleRoleOfPackage';
import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';

import { findRolesWithMechManifestFaults } from './findRolesWithMechManifestFaults';

const PER = {
  per: { default: { time: { wall: 'PT2M' } } },
} satisfies RoleMechManifest['budget'];
const EVERY_HOUR = 'rhx get cron://PT1H --output echo';

/**
 * .what = a package of two roles: a surfer with this `mech`, and a coach whose skill is sound; the
 *   surfer has the skills `tide.guard` and `wax.board`
 */
const genRegistryOf = (input: {
  mech: RoleMechManifest;
  files?: Record<string, string>;
}) => {
  const dir = genTempDir({ slug: 'mech-faults' });
  return genSampleRegistryOfPackage({
    dir,
    roles: [
      genSampleRoleOfPackage({
        dir,
        slug: 'surfer',
        files: {
          'skills/tide.guard.sh': '#!/usr/bin/env bash\n',
          'skills/wax.board.sh': '#!/usr/bin/env bash\n',
          ...input.files,
        },
        role: { mech: input.mech },
      }),
      genSampleRoleOfPackage({
        dir,
        slug: 'coach',
        files: { 'skills/say.hello.sh': '#!/usr/bin/env bash\n' },
        role: { mech: { budget: PER } },
      }),
    ],
  });
};

const findIn = (input: { registry: ReturnType<typeof genRegistryOf> }) =>
  findRolesWithMechManifestFaults({
    registry: input.registry,
    rhachet: { version: '1.0.0' },
  });

const CASES_SOUND: { description: string; mech: RoleMechManifest }[] = [
  { description: 'a default for each skill', mech: { budget: PER } },
  {
    description: 'a maximum for each skill',
    mech: { budget: { per: { maximum: { time: { wall: 'PT2M' } } } } },
  },
  {
    description: 'a budget at each skill',
    mech: {
      skills: {
        'tide.guard': { budget: { time: { wall: 'PT5S' } } },
        'wax.board': { budget: { proc: { width: 'TASK 1' } } },
      },
    },
  },
  {
    description: 'a trigg that calls a skill of a peer role',
    mech: {
      budget: PER,
      triggs: { cron: [{ source: EVERY_HOUR, invoke: 'rhx say.hello' }] },
    },
  },
  {
    description: 'a trigg that calls a skill of another package, by `--repo`',
    mech: {
      budget: PER,
      triggs: {
        cron: [
          { source: EVERY_HOUR, invoke: 'rhx git.bundle --repo ehmpathy' },
        ],
      },
    },
  },
];

const CASES_FAULT: {
  description: string;
  mech: RoleMechManifest;
  place: string;
  what: string;
}[] = [
  {
    description: 'no budget at all',
    mech: {},
    place: 'mech.budget',
    what: 'no budget reaches 2 skills `tide.guard`, `wax.board`',
  },
  {
    description: 'a budget at one skill of two',
    mech: { skills: { 'tide.guard': { budget: { time: { wall: 'PT5S' } } } } },
    place: 'mech.budget',
    what: 'no budget reaches the skill `wax.board`',
  },
  {
    description: 'a sum, which limits no one invocation',
    mech: { budget: { sum: { iron: { ram: { size: 'GiB 2' } } } } },
    place: 'mech.budget',
    what: 'no budget reaches 2 skills',
  },
  {
    description: "a keeper's name that no file has",
    mech: {
      budget: PER,
      skills: { 'tide.gaurd': { keeper: { reason: 'later turns ask it' } } },
    },
    place: 'mech.skills.tide.gaurd',
    what: "did you mean 'tide.guard'?",
  },
  {
    description: 'a keeper with an empty reason',
    mech: { budget: PER, skills: { 'tide.guard': { keeper: { reason: '' } } } },
    place: 'mech.skills.tide.guard.keeper',
    what: 'reason',
  },
  {
    description: 'a pattern that will not compile',
    mech: {
      budget: PER,
      triggs: {
        hook: [
          {
            source: 'hook://brain.onTool',
            filter: { what: 'Write(', when: null },
            invoke: 'rhx tide.guard',
          },
        ],
      },
    },
    place: 'mech.triggs.hook[hook://brain.onTool · rhx tide.guard]',
    what: "won't compile",
  },
  {
    description: 'an `invoke` with a pipe in it',
    mech: {
      budget: PER,
      triggs: {
        cron: [{ source: EVERY_HOUR, invoke: 'rhx tide.guard | head' }],
      },
    },
    place: 'mech.triggs.cron[cron://PT1H · rhx tide.guard | head]',
    what: 'it has a pipe',
  },
  {
    description: 'an `invoke` of a skill that no role of the package has',
    mech: {
      budget: PER,
      triggs: { cron: [{ source: EVERY_HOUR, invoke: 'rhx reef.count' }] },
    },
    place: 'mech.triggs.cron[cron://PT1H · rhx reef.count]',
    what: 'if it is of another package, say which, by `--repo`',
  },
  {
    description: "an `invoke` by this package's own slug, of a skill it lacks",
    mech: {
      budget: PER,
      triggs: {
        cron: [
          { source: EVERY_HOUR, invoke: 'rhx reef.count --repo surfschool' },
        ],
      },
    },
    place: 'mech.triggs.cron[cron://PT1H · rhx reef.count --repo surfschool]',
    what: "no role here has a skill 'reef.count'",
  },
  {
    description: 'a call of another package, with no limit from here',
    mech: {
      skills: {
        'tide.guard': { budget: { time: { wall: 'PT5S' } } },
        'wax.board': { budget: { time: { wall: 'PT5S' } } },
      },
      triggs: {
        cron: [
          { source: EVERY_HOUR, invoke: 'rhx git.bundle --repo ehmpathy' },
        ],
      },
    },
    place: 'mech.triggs.cron[cron://PT1H · rhx git.bundle --repo ehmpathy]',
    what: 'no budget of this role reaches it',
  },
  {
    description: 'two triggs that are one',
    mech: {
      budget: PER,
      triggs: {
        cron: [
          { source: EVERY_HOUR, invoke: 'rhx tide.guard' },
          { source: EVERY_HOUR, invoke: 'rhx tide.guard' },
        ],
      },
    },
    place: 'mech.triggs.cron[cron://PT1H · rhx tide.guard]',
    what: 'has the same `source` and `invoke`',
  },
  {
    description: 'a budget above the maximum of its own role',
    mech: {
      budget: { per: { maximum: { time: { wall: 'PT1M' } } } },
      skills: { 'tide.guard': { budget: { time: { wall: 'PT5M' } } } },
    },
    place: 'mech.skills.tide.guard.budget.time.wall',
    what: 'PT1M',
  },
  {
    description: 'a disk maximum over skills that have no disk key',
    mech: {
      budget: {
        per: { ...PER.per, maximum: { iron: { disk: { size: 'MiB 10' } } } },
      },
    },
    place: 'mech.budget.per.maximum.iron.disk.size',
    what: 'so it limits none',
  },
];

describe('findRolesWithMechManifestFaults (integration)', () => {
  given('[case1] a role that is sound', () => {
    CASES_SOUND.forEach(({ description, mech }, index) =>
      when(`[t${index}] ${description}`, () => {
        const registry = genRegistryOf({ mech });
        then('it has no fault', () => {
          expect(findIn({ registry })).toEqual([]);
        });
      }),
    );
  });

  given('[case2] a role with one fault', () => {
    CASES_FAULT.forEach(({ description, mech, place, what }, index) =>
      when(`[t${index}] ${description}`, () => {
        const registry = genRegistryOf({ mech });
        then('it is named once, by its place, with what to do', () => {
          const [found, ...others] = findIn({ registry });
          expect(others).toEqual([]);
          expect(found?.role).toEqual('surfer');
          expect(found?.place).toEqual(place);
          expect(found?.what).toContain(what);
        });
      }),
    );
  });

  given('[case3] a mech.yml that a person wrote', () => {
    const registry = genRegistryOf({
      mech: { budget: PER },
      files: { 'mech.yml': 'budget:\n  per:\n' },
    });
    when('[t0] the build has a `mech` too', () => {
      then('the file is named, since it ships to no one', () => {
        const [found, ...others] = findIn({ registry });
        expect(others).toEqual([]);
        expect(found?.place).toEqual('mech.yml');
        expect(found?.what).toContain('written by hand');
      });
    });
  });

  given('[case4] a file under `skills/` that can not run', () => {
    const dir = genTempDir({ slug: 'mech-faults-notes' });
    const role = genSampleRoleOfPackage({
      dir,
      slug: 'surfer',
      files: { 'briefs/tide.md': '# tide\n' },
      role: { skills: { dirs: { uri: `${dir}/roles/surfer/briefs` } } },
    });
    const registry = genSampleRegistryOfPackage({ dir, roles: [role] });
    when('[t0] no budget reaches it', () => {
      then('it is no fault, since it is no skill', () => {
        expect(findIn({ registry })).toEqual([]);
      });
    });
  });
});
