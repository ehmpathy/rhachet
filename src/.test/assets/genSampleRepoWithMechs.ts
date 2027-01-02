import { genTempDir } from 'test-fns';

import { ContextCli } from '@src/domain.objects/ContextCli';

import {
  existsSync,
  mkdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

const PACKAGE = join('node_modules', 'rhachet-roles-surfschool');

/** where each `mech.yml`, and what stands beside it, is */
export const SAMPLE_MECH_FILES = {
  package: join(PACKAGE, 'dist', 'surfer', 'mech.yml'),
  packageManifest: join(PACKAGE, 'rhachet.repo.yml'),
  link: '.agent/repo=surfschool/role=surfer/mech.yml',
  own: '.agent/repo=.this/role=any/mech.yml',
  mod: '.agent/repo=.mods/role=surfer/mech.yml',
  modBoot: '.agent/repo=.mods/role=surfer/boot.yml',
  repo: '.agent/budget.mech.yml',
  actors: '.agent/actors.yml',
};

/**
 * .what = a repo with one package's role, `surfschool/surfer`, as `roles link` leaves it, and one role
 *   of its own, `.this/any`, each with two skills
 * .why = who has a mech, whose budget binds, and what a fault costs are each asked of the same few files
 *
 * .note = `files` is by the names of `SAMPLE_MECH_FILES`. one that isn't there has no file
 * .note = `put` writes one anew, as an edit would, and with null takes it away
 */
export const genSampleRepoWithMechs = (input: {
  slug: string;
  files: Partial<Record<keyof typeof SAMPLE_MECH_FILES, string[]>>;
}): {
  gitroot: string;
  context: ContextCli;
  put: (of: keyof typeof SAMPLE_MECH_FILES, lines: string[] | null) => void;
} => {
  const gitroot = realpathSync(genTempDir({ slug: input.slug }));
  const putAt = (path: string, content: string): void => {
    mkdirSync(dirname(join(gitroot, path)), { recursive: true });
    writeFileSync(join(gitroot, path), content);
  };
  const put = (
    of: keyof typeof SAMPLE_MECH_FILES,
    lines: string[] | null,
  ): void => {
    const path = SAMPLE_MECH_FILES[of];
    if (lines) return putAt(path, `${lines.join('\n')}\n`);
    rmSync(join(gitroot, path), { force: true });
  };

  // the package, and the repo that asks for it
  putAt(
    'package.json',
    '{"devDependencies":{"rhachet-roles-surfschool":"1.0.0"}}\n',
  );
  putAt(
    join(PACKAGE, 'package.json'),
    '{"name":"rhachet-roles-surfschool","version":"1.0.0"}\n',
  );
  const role = join(PACKAGE, 'dist', 'surfer');
  putAt(join(role, 'skills', 'wax.board.sh'), 'echo waxed\n');
  putAt(join(role, 'skills', 'tide.guard.sh'), 'exit 0\n');
  put('packageManifest', [
    'slug: surfschool',
    'roles:',
    '  - slug: surfer',
    ...(input.files.package ? ['    mech: dist/surfer/mech.yml'] : []),
  ]);
  Object.entries(SAMPLE_MECH_FILES).forEach(([name]) => {
    const of = name as keyof typeof SAMPLE_MECH_FILES;
    const lines = input.files[of];
    if (lines) put(of, lines);
  });

  // its links
  const roleDir = join(gitroot, '.agent', 'repo=surfschool', 'role=surfer');
  mkdirSync(roleDir, { recursive: true });
  symlinkSync(join(gitroot, role, 'skills'), join(roleDir, 'skills'), 'dir');
  if (existsSync(join(gitroot, SAMPLE_MECH_FILES.package)))
    symlinkSync(
      join(gitroot, SAMPLE_MECH_FILES.package),
      join(gitroot, SAMPLE_MECH_FILES.link),
    );

  // the repo's own role
  const own = join('.agent', 'repo=.this', 'role=any', 'skills');
  putAt(join(own, 'use.testdb.sh'), 'exit 0\n');
  putAt(join(own, 'say.hello.sh'), 'echo hello\n');

  return {
    gitroot,
    context: new ContextCli({ cwd: gitroot, gitroot }),
    put,
  };
};
