import { given, then, when } from 'test-fns';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asRoleMechManifestOfYaml } from './asRoleMechManifestOfYaml';

describe('asRoleMechManifestOfYaml (integration)', () => {
  given('[case1] the file of a role that writes every part it may', () => {
    const text = readFileSync(
      join(__dirname, '../../../.test/assets/mech/role.mechanic.mech.yml'),
      'utf-8',
    );

    when('[t0] it is read', () => {
      const { manifest, faults } = asRoleMechManifestOfYaml({
        text,
        file: '.agent/repo=.this/role=any/mech.yml',
        owner: 'here',
        by: 'role',
      });

      then('it is whole, with no fault', () => {
        expect(faults).toEqual([]);
        expect(manifest.triggs?.sock).toHaveLength(2);
        expect(manifest).toMatchSnapshot();
      });
    });
  });
});
