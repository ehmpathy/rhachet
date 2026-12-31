import { ConstraintError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { genTempDirPhysical } from '@src/.test/infra/genTempDirPhysical';
import { RoleRegistryManifest } from '@src/domain.objects/RoleRegistryManifest';

import * as fs from 'node:fs';
import * as path from 'node:path';
import { getRoleRegistryManifest } from './getRoleRegistryManifest';

describe('getRoleRegistryManifest', () => {
  given('[case1] valid manifest file', () => {
    const tempDir = genTempDirPhysical({ slug: 'rhachet-test-valid' });
    const validManifest = `
slug: ehmpathy
readme: README.md
roles:
  - slug: mechanic
    readme: src/roles/mechanic/readme.md
    briefs:
      dirs: src/roles/mechanic/briefs
    skills:
      dirs: src/roles/mechanic/skills
    inits:
      dirs: src/roles/mechanic/inits
      exec:
        - setup.init.sh
`;

    beforeAll(() => {
      fs.writeFileSync(path.join(tempDir, 'rhachet.repo.yml'), validManifest);
    });
    when('[t0] manifest is read', () => {
      then('returns a RoleRegistryManifest instance', () => {
        const result = getRoleRegistryManifest({ packageRoot: tempDir });
        expect(result).toBeInstanceOf(RoleRegistryManifest);
      });

      then('slug is "ehmpathy"', () => {
        const result = getRoleRegistryManifest({ packageRoot: tempDir });
        expect(result.slug).toEqual('ehmpathy');
      });

      then('readme is resolved to absolute path', () => {
        const result = getRoleRegistryManifest({ packageRoot: tempDir });
        expect(result.readme).toEqual({ uri: path.join(tempDir, 'README.md') });
      });

      then('roles array has one role', () => {
        const result = getRoleRegistryManifest({ packageRoot: tempDir });
        expect(result.roles).toHaveLength(1);
      });

      then('role.slug is "mechanic"', () => {
        const result = getRoleRegistryManifest({ packageRoot: tempDir });
        expect(result.roles[0]?.slug).toEqual('mechanic');
      });

      then('role.inits.exec is resolved to absolute path', () => {
        const result = getRoleRegistryManifest({ packageRoot: tempDir });
        expect(result.roles[0]?.inits?.exec).toEqual([
          { cmd: path.join(tempDir, 'setup.init.sh') },
        ]);
      });
    });
  });

  given('[case2] manifest with multiple roles', () => {
    const tempDir = genTempDirPhysical({ slug: 'rhachet-test-multi' });
    const multiRoleManifest = `
slug: bhuild
readme: README.md
roles:
  - slug: behaver
    readme: src/roles/behaver/readme.md
    briefs:
      dirs:
        - src/roles/behaver/briefs
        - src/roles/behaver/extra-briefs
    skills:
      dirs: src/roles/behaver/skills
  - slug: reviewer
    readme: src/roles/reviewer/readme.md
    briefs:
      dirs: src/roles/reviewer/briefs
    skills:
      dirs: src/roles/reviewer/skills
`;

    beforeAll(() => {
      fs.writeFileSync(
        path.join(tempDir, 'rhachet.repo.yml'),
        multiRoleManifest,
      );
    });
    when('[t0] manifest is read', () => {
      then('roles array has two roles', () => {
        const result = getRoleRegistryManifest({ packageRoot: tempDir });
        expect(result.roles).toHaveLength(2);
      });

      then('first role.briefs.dirs is resolved array of uri objects', () => {
        const result = getRoleRegistryManifest({ packageRoot: tempDir });
        expect(result.roles[0]?.briefs.dirs).toEqual([
          { uri: path.join(tempDir, 'src/roles/behaver/briefs') },
          { uri: path.join(tempDir, 'src/roles/behaver/extra-briefs') },
        ]);
      });

      then('second role.slug is "reviewer"', () => {
        const result = getRoleRegistryManifest({ packageRoot: tempDir });
        expect(result.roles[1]?.slug).toEqual('reviewer');
      });
    });
  });

  given('[case3] manifest file does not exist', () => {
    const tempDir = genTempDirPhysical({ slug: 'rhachet-test-absent' });

    when('[t0] getRoleRegistryManifest is called', () => {
      then('throws ConstraintError with "not found" message', async () => {
        const error = await getError(() =>
          getRoleRegistryManifest({ packageRoot: tempDir }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('rhachet.repo.yml not found');
      });
    });
  });

  given('[case4] manifest file has invalid yaml', () => {
    const tempDir = genTempDirPhysical({ slug: 'rhachet-test-badyaml' });
    const invalidYaml = `
slug: ehmpathy
readme: README.md
roles:
  - slug: mechanic
    briefs:
      - this: is: invalid: yaml: syntax
`;

    beforeAll(() => {
      fs.writeFileSync(path.join(tempDir, 'rhachet.repo.yml'), invalidYaml);
    });
    when('[t0] getRoleRegistryManifest is called', () => {
      then('throws ConstraintError with "invalid yaml" message', async () => {
        const error = await getError(() =>
          getRoleRegistryManifest({ packageRoot: tempDir }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('invalid yaml');
      });
    });
  });

  given('[case5] manifest file has invalid schema', () => {
    const tempDir = genTempDirPhysical({ slug: 'rhachet-test-badschema' });
    const invalidSchema = `
slug: ehmpathy
readme: README.md
roles:
  - slug: mechanic
    # lacks required briefs and skills
`;

    beforeAll(() => {
      fs.writeFileSync(path.join(tempDir, 'rhachet.repo.yml'), invalidSchema);
    });
    when('[t0] getRoleRegistryManifest is called', () => {
      then('throws ConstraintError with "invalid schema" message', async () => {
        const error = await getError(() =>
          getRoleRegistryManifest({ packageRoot: tempDir }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('invalid schema');
      });
    });
  });

  given('[case6] manifest with optional inits omitted', () => {
    const tempDir = genTempDirPhysical({ slug: 'rhachet-test-noinits' });
    const noInitsManifest = `
slug: minimal
readme: README.md
roles:
  - slug: basic
    readme: readme.md
    briefs:
      dirs: briefs
    skills:
      dirs: skills
`;

    beforeAll(() => {
      fs.writeFileSync(path.join(tempDir, 'rhachet.repo.yml'), noInitsManifest);
    });
    when('[t0] manifest is read', () => {
      then('role.inits is undefined', () => {
        const result = getRoleRegistryManifest({ packageRoot: tempDir });
        expect(result.roles[0]?.inits).toBeUndefined();
      });

      then('role.mechFile is undefined', () => {
        const result = getRoleRegistryManifest({ packageRoot: tempDir });
        expect(result.roles[0]?.mechFile).toBeUndefined();
      });
    });
  });

  given('[case7] manifest with a role that has a mech.yml', () => {
    const tempDir = genTempDirPhysical({ slug: 'rhachet-test-mech' });
    const mechManifest = `
slug: minimal
readme: README.md
roles:
  - slug: basic
    readme: readme.md
    briefs:
      dirs: briefs
    skills:
      dirs: skills
    mech: roles/basic/mech.yml
`;

    beforeAll(() => {
      fs.writeFileSync(path.join(tempDir, 'rhachet.repo.yml'), mechManifest);
    });
    when('[t0] manifest is read', () => {
      then('role.mechFile is its absolute path', () => {
        const result = getRoleRegistryManifest({ packageRoot: tempDir });
        expect(result.roles[0]?.mechFile).toEqual({
          uri: path.join(tempDir, 'roles/basic/mech.yml'),
        });
      });
    });
  });
});
