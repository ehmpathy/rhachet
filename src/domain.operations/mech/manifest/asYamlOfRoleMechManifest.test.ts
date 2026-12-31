import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asRoleMechManifestOfYaml } from './asRoleMechManifestOfYaml';
import { asYamlOfRoleMechManifest } from './asYamlOfRoleMechManifest';

const asTextOf = (manifest: RoleMechManifest) =>
  asYamlOfRoleMechManifest({ manifest, rhachet: { version: '1.60.0' } });

const asReadOf = (text: string) => {
  const { manifest, faults } = asRoleMechManifestOfYaml({
    text,
    file: 'mech.yml',
    owner: 'package',
    by: 'role',
  });
  return { manifest, faults };
};

const CASES: { description: string; given: RoleMechManifest }[] = [
  { description: 'naught', given: {} },
  {
    description: 'every part there is',
    given: asReadOf(
      readFileSync(
        join(__dirname, '../../../.test/assets/mech/role.mechanic.mech.yml'),
        'utf-8',
      ),
    ).manifest,
  },
  {
    description: 'reasons with a colon, quotes, a hash, and a line break',
    given: {
      skills: {
        'eco.burn': {
          keeper: { reason: 'it\'s up: "for now" # and after' },
          budget: { time: { wall: 'PT9S' }, reason: 'one line,\nand one more' },
        },
        // names that yaml would read as a number, a yes, and a null
        '12': { budget: { time: { wall: 'PT9S' } } },
        yes: { budget: { time: { wall: 'PT9S' } } },
        null: { budget: { time: { wall: 'PT9S' } } },
      },
      triggs: {
        hook: [
          {
            source: 'hook://brain.onTool',
            filter: { what: '*', when: null },
            invoke: "rhx eco.lint --only 'a: b # c'",
          },
        ],
      },
    },
  },
];

describe('asYamlOfRoleMechManifest', () => {
  CASES.forEach((thisCase) =>
    test(`written, and read back the same: ${thisCase.description}`, () => {
      expect(asReadOf(asTextOf(thisCase.given))).toEqual({
        manifest: thisCase.given,
        faults: [],
      });
    }),
  );

  test('a build as its author typed it: the short form stays, and a shape goes to words', () => {
    const text = asTextOf({
      budget: {
        time: { wall: { minutes: 2 } },
        per: { default: { time: { wall: { milliseconds: 800 } } } },
      },
      skills: { 'use.testdb': { keeper: { reason: 'tests share it' } } },
      triggs: {
        cron: [
          {
            source: 'rhx get cron://PT1H --output echo',
            invoke: 'rhx git.repo.bundle',
          },
        ],
      },
    });
    expect(text).toMatchSnapshot();
    expect(asReadOf(text)).toEqual({
      manifest: {
        budget: {
          per: {
            default: { time: { wall: 'PT0.8S' } },
            maximum: { time: { wall: 'PT120S' } },
          },
        },
        skills: { 'use.testdb': { keeper: { reason: 'tests share it' } } },
        triggs: {
          cron: [
            {
              source: 'rhx get cron://PT1H --output echo',
              invoke: 'rhx git.repo.bundle',
            },
          ],
        },
      },
      faults: [],
    });
  });

  test('it judges naught: a slip in a build is in the file, for its parser to name', () => {
    const { faults } = asReadOf(
      asTextOf({ triggs: { cron: [{ source: 'PT1H', invoke: 'rhx a' }] } }),
    );
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatchObject({ answer: 'skipped', line: 4 });
  });
});
