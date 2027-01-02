import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

const ROOT = join(__dirname, '..', '..');

/**
 * .what = a role package in typescript, compiled against rhachet's published entry, as its author does
 * .why = the types an author meets are the ones in `dist/`, through the `exports` of package.json;
 *   a test in `src/` reads neither
 */
const buildRolePackage = (input: {
  slug: string;
  role: string[];
  skills?: string[];
  more?: string[];
}): { dir: string; status: number | null; said: string } => {
  const dir = genTempDir({ slug: input.slug, git: true });
  mkdirSync(join(dir, 'node_modules'));
  symlinkSync(ROOT, join(dir, 'node_modules', 'rhachet'));
  symlinkSync(join(ROOT, 'node_modules', '@types'), join(dir, 'node_modules', '@types'));
  mkdirSync(join(dir, 'roles', 'ecologist', 'skills'), { recursive: true });
  mkdirSync(join(dir, 'roles', 'ecologist', 'briefs'), { recursive: true });
  writeFileSync(join(dir, 'readme.md'), '# eco\n');
  writeFileSync(join(dir, 'roles', 'ecologist', 'readme.md'), '# ecologist\n');
  writeFileSync(
    join(dir, 'roles', 'ecologist', 'boot.yml'),
    'budget: { tokens: 5000 }\nskills: { say: [] }\n',
  );
  for (const skill of input.skills ?? [])
    writeFileSync(
      join(dir, 'roles', 'ecologist', 'skills', `${skill}.sh`),
      '#!/usr/bin/env bash\n',
      { mode: 0o755 },
    );
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'rhachet-roles-eco', version: '1.0.0', main: 'index.js' }),
  );
  writeFileSync(
    join(dir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        module: 'node16',
        moduleResolution: 'node16',
        target: 'es2022',
        strict: true,
        exactOptionalPropertyTypes: true,
        skipLibCheck: true,
        types: ['node'],
      },
      files: ['index.ts'],
    }),
  );
  writeFileSync(
    join(dir, 'index.ts'),
    [
      "import { Role, RoleRegistry } from 'rhachet/actors';",
      "const dir = __dirname + '/roles/ecologist';",
      'const role = new Role({',
      "  slug: 'ecologist',",
      "  name: 'Ecologist',",
      "  purpose: 'keep the reef',",
      "  readme: { uri: dir + '/readme.md' },",
      '  traits: [],',
      "  briefs: { dirs: { uri: dir + '/briefs' } },",
      ...input.role,
      '});',
      'export const getRoleRegistry = () =>',
      "  new RoleRegistry({ slug: 'eco', readme: { uri: __dirname + '/readme.md' }, roles: [role] });",
      ...(input.more ?? []),
      '',
    ].join('\n'),
  );
  const built = spawnSync(process.execPath, [
    join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc'),
    '-p',
    dir,
  ]);
  return { dir, status: built.status, said: built.stdout.toString('utf-8') };
};

describe('a role package, built from the published entry', () => {
  given('[case1] a role with a `mech`: a budget, a keeper, and one trigg of each kind', () => {
    const built = useBeforeAll(async () =>
      buildRolePackage({
        slug: 'role-package-mech',
        skills: ['reef.serve', 'reef.lint', 'reef.count', 'reef.react'],
        role: [
          "  boot: { uri: dir + '/boot.yml' },",
          "  skills: { dirs: { uri: dir + '/skills' } },",
          '  mech: {',
          '    budget: {',
          "      time: { wall: 'PT2M' },",
          "      per: { default: { time: { wall: { seconds: 15 } }, iron: { ram: { size: 'MiB 512' } } } },",
          '    },',
          '    skills: {',
          "      'reef.serve': { keeper: { reason: 'later turns read from it' } },",
          "      'reef.lint': { budget: { proc: { width: 'TASK 2' }, reason: 'week ledger max 2' } },",
          '    },',
          '    triggs: {',
          '      hook: [',
          '        {',
          "          source: 'hook://brain.onTool',",
          "          filter: { what: 'Write|Edit', when: 'after' },",
          "          invoke: 'rhx reef.lint --scope edited',",
          "          budget: { time: { wall: 'PT0.8S' }, reason: 'the edit waits on it' },",
          '        },',
          '      ],',
          "      cron: [{ source: 'rhx get cron://PT1H --output echo', invoke: 'rhx reef.count' }],",
          '      sock: [',
          "        { source: 'rhx get sock://github.events --output echo', filter: { what: 'review' }, invoke: 'rhx reef.react' },",
          '      ],',
          '    },',
          '  },',
        ],
      }),
    );

    when('[t0] its author builds it, then runs `repo introspect`', () => {
      const run = useBeforeAll(async () =>
        invokeRhachetCliBinary({ args: ['repo', 'introspect'], cwd: built.dir }),
      );

      then('it compiles', () => {
        expect({ status: built.status, said: built.said }).toEqual({ status: 0, said: '' });
      });
      then('introspect names both files it wrote', () => {
        expect(run.status).toEqual(0);
        expect(run.stdout).toContain('+ rhachet.repo.yml');
        expect(run.stdout).toContain('+ roles/ecologist/mech.yml');
      });
      then('the manifest names the mech.yml', () => {
        expect(readFileSync(join(built.dir, 'rhachet.repo.yml'), 'utf-8')).toContain(
          'mech: roles/ecologist/mech.yml',
        );
      });
      then('the mech.yml is the build, key for key', () => {
        const text = readFileSync(join(built.dir, 'roles', 'ecologist', 'mech.yml'), 'utf-8');
        expect(text).toContain('wall: PT15S');
        expect(text.replace(/rhachet@[^\s,]+/, 'rhachet@<version>')).toMatchSnapshot();
      });
    });
  });

  given('[case2] a role written before there were mechs, with `refs: []` in it', () => {
    const built = useBeforeAll(async () =>
      buildRolePackage({
        slug: 'role-package-before',
        role: ["  skills: { dirs: { uri: dir + '/skills' }, refs: [] },"],
      }),
    );

    when('[t0] its author builds it, then runs `repo introspect`', () => {
      const run = useBeforeAll(async () =>
        invokeRhachetCliBinary({ args: ['repo', 'introspect'], cwd: built.dir }),
      );

      then('it compiles, and it loads', () => {
        expect({ status: built.status, said: built.said }).toEqual({ status: 0, said: '' });
        expect(run.status).toEqual(0);
      });
      then('it has no mech.yml, and its manifest names none', () => {
        expect(existsSync(join(built.dir, 'roles', 'ecologist', 'mech.yml'))).toEqual(false);
        const manifest = readFileSync(join(built.dir, 'rhachet.repo.yml'), 'utf-8');
        expect(manifest).not.toContain('mech');
        expect(asSnapshotSafe(manifest)).toMatchSnapshot();
      });
    });
  });

  given('[case3] a role whose `mech` has an amount with no unit', () => {
    const built = useBeforeAll(async () =>
      buildRolePackage({
        slug: 'role-package-unitless',
        role: [
          "  skills: { dirs: { uri: dir + '/skills' } },",
          '  mech: { budget: { iron: { ram: { size: 512 } } } },',
        ],
      }),
    );

    when('[t0] its author builds it', () => {
      then('it does not compile, and the line is named', () => {
        expect(built.status).not.toEqual(0);
        expect(built.said).toContain('index.ts(11,');
      });
    });
  });

  given('[case4] a consumer builds a `RoleTrigg`, a `RoleSkill`, and a `MechBudget` of its own', () => {
    const built = useBeforeAll(async () =>
      buildRolePackage({
        slug: 'role-package-classes',
        role: ["  skills: { dirs: { uri: dir + '/skills' } },"],
        more: [
          "import { MechBudget, RoleSkill, RoleTrigg } from 'rhachet/actors';",
          'const budget = new MechBudget({',
          "  time: { wall: 'PT15S', cpu: null },",
          "  iron: { cpu: { rate: 'CORE 1' }, ram: { size: 'MiB 512' }, disk: { size: null, rate: null } },",
          "  proc: { width: 'TASK 2', depth: null },",
          "  reason: 'the edit waits on it',",
          '});',
          "const whose = { repo: 'eco', role: 'ecologist' };",
          "const trigg = new RoleTrigg<'hook'>({",
          '  ...whose,',
          "  kind: 'hook',",
          "  source: 'hook://brain.onTool',",
          "  filter: { what: 'Write|Edit', when: 'after' },",
          "  invoke: 'rhx reef.lint',",
          '  budget,',
          '});',
          'const skill = new RoleSkill({',
          '  ...whose,',
          "  slug: 'reef.lint',",
          "  path: 'skills/reef.lint.sh',",
          '  keeper: null,',
          '  budget,',
          '});',
          'const isOfClass = [',
          '  trigg instanceof RoleTrigg,',
          '  skill instanceof RoleSkill,',
          '  trigg.budget instanceof MechBudget,',
          '  skill.budget instanceof MechBudget,',
          '];',
          'console.log(JSON.stringify({ trigg, skill, isOfClass }));',
        ],
      }),
    );

    when('[t0] its author builds it, then runs it', () => {
      then('it compiles', () => {
        expect({ status: built.status, said: built.said }).toEqual({ status: 0, said: '' });
      });
      then('each is of its class, with each key as it was given', () => {
        const run = spawnSync(process.execPath, [join(built.dir, 'index.js')]);
        expect(run.stderr.toString('utf-8')).toEqual('');
        const made = JSON.parse(run.stdout.toString('utf-8'));
        expect(made.isOfClass).toEqual([true, true, true, true]);
        expect(made.trigg.source).toEqual('hook://brain.onTool');
        expect(made.skill.budget).toEqual(made.trigg.budget);
        expect(made).toMatchSnapshot();
      });
    });
  });
});
