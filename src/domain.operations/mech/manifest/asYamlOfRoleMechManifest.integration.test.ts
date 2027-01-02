import { given, then, when } from 'test-fns';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asRoleMechManifestOfYaml } from './asRoleMechManifestOfYaml';
import { asYamlOfRoleMechManifest } from './asYamlOfRoleMechManifest';

const asRead = (text: string) => {
  const { manifest, faults } = asRoleMechManifestOfYaml({
    text,
    file: 'mech.yml',
    owner: 'package',
    by: 'role',
  });
  return { manifest, faults };
};

describe('asYamlOfRoleMechManifest (integration)', () => {
  given('[case1] the file of a role that writes every part it may', () => {
    const { manifest } = asRead(
      readFileSync(
        join(__dirname, '../../../.test/assets/mech/role.mechanic.mech.yml'),
        'utf-8',
      ),
    );

    when('[t0] it is written, and read back', () => {
      const back = asRead(
        asYamlOfRoleMechManifest({ manifest, rhachet: { version: '1.60.0' } }),
      );

      then('it is the same, with no fault', () => {
        expect(back).toEqual({ manifest, faults: [] });
      });
    });
  });
});
