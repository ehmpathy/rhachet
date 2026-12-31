import { given, then, useBeforeAll, useThen, when } from 'test-fns';

import {
  genSampleRepoWithLinkedRole,
  putSampleFile,
} from '@src/.test/assets/genSampleRepoWithLinkedRole';
import { syncRoleModdedViews } from '@src/domain.operations/mods/syncRoleModdedViews';

import {
  existsSync,
  lstatSync,
  readFileSync,
  renameSync,
  symlinkSync,
} from 'node:fs';
import { join } from 'node:path';
import { setLinkedRolesLinkedAnew } from './setLinkedRolesLinkedAnew';

const REF = { repo: 'ehmpathy', role: 'mechanic' };

/**
 * .what = the manifest of the sample's package, with its one role under a slug
 */
const asManifestText = (input: { role: string }): string =>
  [
    'slug: ehmpathy',
    'readme: readme.md',
    'roles:',
    `  - slug: ${input.role}`,
    '    readme: readme.md',
    '    briefs: { dirs: dist/roles/mechanic/briefs }',
    '    skills: { dirs: dist/roles/mechanic/skills }',
    '',
  ].join('\n');

/**
 * .what = a repo whose package sits in a dir with its version in the name, as pnpm lays it out
 */
const genRepoOfPnpm = (input: { slug: string; withMod: boolean }) => {
  const sample = genSampleRepoWithLinkedRole(input);
  const modules = join(sample.repo, 'node_modules');
  const pkg = join(modules, 'rhachet-roles-ehmpathy');
  putSampleFile({ path: join(pkg, 'readme.md'), content: 'hang ten' });
  putSampleFile({
    path: join(pkg, 'rhachet.repo.yml'),
    content: asManifestText({ role: REF.role }),
  });
  for (const version of ['v1', 'v2'])
    putSampleFile({
      path: join(modules, '.pnpm', version, 'keep.txt'),
      content: '',
    });

  // the package moves to its versioned dir, and node_modules has a link to it
  const dirV1 = join(modules, '.pnpm', 'v1', 'pkg');
  const dirV2 = join(modules, '.pnpm', 'v2', 'pkg');
  renameSync(pkg, dirV1);
  symlinkSync(dirV1, pkg, 'dir');
  return { ...sample, pkg, dirV1, dirV2 };
};

/**
 * .what = the ctime of each link of the role, to tell whether one was written
 */
const getAllTimes = (input: { roleDir: string }): string[] =>
  ['readme.md', 'briefs', 'skills'].flatMap((name) => [
    `${name} ${lstatSync(join(input.roleDir, name), { bigint: true }).ctimeNs}`,
  ]);

describe('setLinkedRolesLinkedAnew', () => {
  given('[case1] a role whose links differ from what its package gives', () => {
    const scene = useBeforeAll(async () =>
      genRepoOfPnpm({ slug: 'links-anew', withMod: false }),
    );

    when('[t0] the links are put in step, from a dir below the root', () => {
      const result = useThen('it succeeds', async () =>
        setLinkedRolesLinkedAnew(
          {},
          { cwd: join(scene.repo, '.agent'), gitroot: scene.repo },
        ),
      );

      then('the role is told, and each link leads to a file', () => {
        expect(result.faults).toEqual([]);
        expect(result.changed).toEqual([REF]);
        expect(
          readFileSync(join(scene.roleDir, 'skills', 'wax.lib.sh'), 'utf8'),
        ).toContain('waxed');
      });
    });

    when('[t1] it is run again', () => {
      const again = useThen('it succeeds', async () => {
        const before = getAllTimes(scene);
        const result = await setLinkedRolesLinkedAnew({}, scene.context);
        return { result, before, after: getAllTimes(scene) };
      });

      then('naught is written, and no role is told', () => {
        expect(again.result.changed).toEqual([]);
        expect(again.after).toEqual(again.before);
      });
    });

    when('[t2] the package no longer names the role', () => {
      const result = useThen('it succeeds', async () => {
        putSampleFile({
          path: join(scene.dirV1, 'rhachet.repo.yml'),
          content: asManifestText({ role: 'diver' }),
        });
        return setLinkedRolesLinkedAnew({}, scene.context);
      });

      then('it is left alone, with no fault', () => {
        expect(result).toMatchObject({ changed: [], faults: [] });
      });
    });

    when('[t3] the manifest of the package would not parse', () => {
      const result = useThen('it succeeds', async () => {
        putSampleFile({
          path: join(scene.dirV1, 'rhachet.repo.yml'),
          content: 'slug: [',
        });
        return setLinkedRolesLinkedAnew({}, scene.context);
      });

      then('the role is told, and has the links it had', () => {
        expect(result.changed).toEqual([]);
        expect(result.faults).toHaveLength(1);
        expect(result.faults[0]).toMatchObject({ ref: REF });
        expect(existsSync(join(scene.roleDir, 'skills', 'wax.lib.sh'))).toEqual(
          true,
        );
      });
    });
  });

  given('[case2] a modded role whose package goes up a version', () => {
    const scene = useBeforeAll(async () => {
      const repo = genRepoOfPnpm({ slug: 'links-anew-mod', withMod: true });
      await setLinkedRolesLinkedAnew({}, repo.context);
      await syncRoleModdedViews({}, repo.context);

      // the next version, in a dir of its own, with one more brief; each link to the last is dead
      renameSync(repo.dirV1, repo.dirV2);
      putSampleFile({
        path: join(repo.dirV2, 'dist/roles/mechanic/briefs/howto.duck-dive.md'),
        content: 'duck dive',
      });
      renameSync(repo.pkg, `${repo.pkg}.prior`);
      symlinkSync(repo.dirV2, repo.pkg, 'dir');
      const result = await setLinkedRolesLinkedAnew({}, repo.context);
      return { ...repo, result };
    });

    when('[t0] the links were put in step', () => {
      const getBrief = (name: string): string =>
        readFileSync(join(scene.roleDir, 'briefs', name), 'utf8');

      then('the mod is still on, with no render after it', () => {
        expect(scene.result.faults).toEqual([]);
        expect(getBrief('rule.require.surf-wax.md')).toEqual('wax on, modded');
        expect(
          existsSync(join(scene.roleDir, 'briefs', 'rule.forbid.wipeouts.md')),
        ).toEqual(false);
      });

      then('the view has the files of the new version', () => {
        expect(getBrief('howto.duck-dive.md')).toEqual('duck dive');
        expect(getBrief('howto.paddle-out.md')).toEqual('paddle out');
        expect(scene.result.views.changed).toEqual([REF.role]);
      });
    });
  });
});
