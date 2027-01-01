import { ConstraintError, getError } from 'helpful-errors';
import { given, then, useBeforeAll, useThen, when } from 'test-fns';

import { genTempDirPhysical } from '@src/.test/infra/genTempDirPhysical';
import { RoleRegistryManifest } from '@src/domain.objects/RoleRegistryManifest';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getRoleRegistryManifest } from './getRoleRegistryManifest';

describe('getRoleRegistryManifest', () => {
  given('[case1] a package with valid rhachet.repo.yml', () => {
    const scene = useBeforeAll(async () => {
      const packageRoot = genTempDirPhysical({ slug: 'rhachet-test-manifest' });

      const validManifest = `
slug: test-repo
readme: readme.md
roles:
  - slug: mechanic
    readme: roles/mechanic/readme.md
    briefs:
      dirs: roles/mechanic/briefs
    skills:
      dirs: roles/mechanic/skills
    inits:
      dirs: roles/mechanic/inits
`;
      writeFileSync(join(packageRoot, 'rhachet.repo.yml'), validManifest);

      return { packageRoot };
    });

    when('[t0] getRoleRegistryManifest is called', () => {
      then('returns a RoleRegistryManifest instance', () => {
        const result = getRoleRegistryManifest({
          packageRoot: scene.packageRoot,
        });
        expect(result).toBeInstanceOf(RoleRegistryManifest);
      });

      then('manifest has correct slug', () => {
        const result = getRoleRegistryManifest({
          packageRoot: scene.packageRoot,
        });
        expect(result.slug).toEqual('test-repo');
      });

      then('manifest has correct readme path', () => {
        const result = getRoleRegistryManifest({
          packageRoot: scene.packageRoot,
        });
        expect(result.readme.uri).toContain('readme.md');
      });

      then('manifest has roles array with one role', () => {
        const result = getRoleRegistryManifest({
          packageRoot: scene.packageRoot,
        });
        expect(result.roles).toHaveLength(1);
        expect(result.roles[0]!.slug).toEqual('mechanic');
      });
    });
  });

  given('[case2] a package without rhachet.repo.yml', () => {
    const scene = useBeforeAll(async () => {
      const packageRoot = genTempDirPhysical({
        slug: 'rhachet-test-no-manifest',
      });
      // no manifest file created
      return { packageRoot };
    });

    when('[t0] getRoleRegistryManifest is called', () => {
      then('throws ConstraintError', async () => {
        const error = await getError(() =>
          getRoleRegistryManifest({ packageRoot: scene.packageRoot }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
      });

      then('error message contains "not found"', async () => {
        const error = await getError(() =>
          getRoleRegistryManifest({ packageRoot: scene.packageRoot }),
        );
        expect(error.message).toContain('not found');
      });

      then('error message contains "rhachet.repo.yml"', async () => {
        const error = await getError(() =>
          getRoleRegistryManifest({ packageRoot: scene.packageRoot }),
        );
        expect(error.message).toContain('rhachet.repo.yml');
      });
    });
  });

  given('[case3] a package with invalid yaml in rhachet.repo.yml', () => {
    const scene = useBeforeAll(async () => {
      const packageRoot = genTempDirPhysical({
        slug: 'rhachet-test-invalid-yaml',
      });

      const invalidYaml = `
slug: test-repo
readme: readme.md
roles:
  - slug: mechanic
    briefs: [invalid: yaml: here
`;
      writeFileSync(join(packageRoot, 'rhachet.repo.yml'), invalidYaml);

      return { packageRoot };
    });

    when('[t0] getRoleRegistryManifest is called', () => {
      then('throws ConstraintError', async () => {
        const error = await getError(() =>
          getRoleRegistryManifest({ packageRoot: scene.packageRoot }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
      });

      then('error message contains "invalid yaml"', async () => {
        const error = await getError(() =>
          getRoleRegistryManifest({ packageRoot: scene.packageRoot }),
        );
        expect(error.message).toContain('invalid yaml');
      });

      then('error message contains "rhachet.repo.yml"', async () => {
        const error = await getError(() =>
          getRoleRegistryManifest({ packageRoot: scene.packageRoot }),
        );
        expect(error.message).toContain('rhachet.repo.yml');
      });
    });
  });

  given('[case4] a package with invalid schema in rhachet.repo.yml', () => {
    const scene = useBeforeAll(async () => {
      const packageRoot = genTempDirPhysical({
        slug: 'rhachet-test-invalid-schema',
      });

      // valid yaml but invalid schema (lacks required fields)
      const invalidSchema = `
slug: test-repo
readme: readme.md
roles:
  - slug: mechanic
`;
      writeFileSync(join(packageRoot, 'rhachet.repo.yml'), invalidSchema);

      return { packageRoot };
    });

    when('[t0] getRoleRegistryManifest is called', () => {
      then('throws ConstraintError', async () => {
        const error = await getError(() =>
          getRoleRegistryManifest({ packageRoot: scene.packageRoot }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
      });

      then('error message contains "invalid schema"', async () => {
        const error = await getError(() =>
          getRoleRegistryManifest({ packageRoot: scene.packageRoot }),
        );
        expect(error.message).toContain('invalid schema');
      });
    });
  });

  given('[case5] a package with multiple roles in rhachet.repo.yml', () => {
    const scene = useBeforeAll(async () => {
      const packageRoot = genTempDirPhysical({
        slug: 'rhachet-test-multi-roles',
      });

      const multiRoleManifest = `
slug: ehmpathy
readme: readme.md
roles:
  - slug: mechanic
    readme: roles/mechanic/readme.md
    briefs:
      dirs: roles/mechanic/briefs
    skills:
      dirs: roles/mechanic/skills
  - slug: reviewer
    readme: roles/reviewer/readme.md
    briefs:
      dirs: roles/reviewer/briefs
    skills:
      dirs: roles/reviewer/skills
    inits:
      dirs: roles/reviewer/inits
`;
      writeFileSync(join(packageRoot, 'rhachet.repo.yml'), multiRoleManifest);

      return { packageRoot };
    });

    when('[t0] getRoleRegistryManifest is called', () => {
      then('returns manifest with multiple roles', () => {
        const result = getRoleRegistryManifest({
          packageRoot: scene.packageRoot,
        });
        expect(result.roles).toHaveLength(2);
      });

      then('first role is mechanic', () => {
        const result = getRoleRegistryManifest({
          packageRoot: scene.packageRoot,
        });
        expect(result.roles[0]!.slug).toEqual('mechanic');
      });

      then('second role is reviewer', () => {
        const result = getRoleRegistryManifest({
          packageRoot: scene.packageRoot,
        });
        expect(result.roles[1]!.slug).toEqual('reviewer');
      });
    });
  });

  given('[case6] a package with a role that has no mech.yml', () => {
    const scene = useBeforeAll(async () => {
      const packageRoot = genTempDirPhysical({ slug: 'rhachet-test-no-mech' });
      writeFileSync(
        join(packageRoot, 'rhachet.repo.yml'),
        `
slug: minimal
readme: README.md
roles:
  - slug: basic
    readme: readme.md
    briefs:
      dirs: briefs
    skills:
      dirs: skills
`,
      );
      return { packageRoot };
    });

    when('[t0] getRoleRegistryManifest is called', () => {
      then('role.mechFile is undefined', () => {
        const result = getRoleRegistryManifest({
          packageRoot: scene.packageRoot,
        });
        expect(result.roles[0]?.mechFile).toBeUndefined();
      });
    });
  });

  given('[case7] a package with a role that has a mech.yml', () => {
    const scene = useBeforeAll(async () => {
      const packageRoot = genTempDirPhysical({ slug: 'rhachet-test-mech' });
      writeFileSync(
        join(packageRoot, 'rhachet.repo.yml'),
        `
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
  - slug: apart
    readme: readme.md
    briefs:
      dirs: briefs
    skills:
      dirs: skills
    mech: /abs/apart/mech.yml
`,
      );
      return { packageRoot };
    });

    when('[t0] getRoleRegistryManifest is called', () => {
      const result = useThen('it reads the manifest', async () =>
        getRoleRegistryManifest({ packageRoot: scene.packageRoot }),
      );

      then('role.mechFile is its absolute path', () => {
        expect(result.roles[0]?.mechFile).toEqual({
          uri: join(scene.packageRoot, 'roles/basic/mech.yml'),
        });
      });

      then(
        'an absolute mech path is its own, as each other path of a role is',
        () => {
          expect(result.roles[1]?.mechFile).toEqual({
            uri: '/abs/apart/mech.yml',
          });
        },
      );
    });
  });
});
