import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { putSampleFile } from '@src/.test/assets/genSampleRepoWithLinkedRole';
import type { RoleManifest } from '@src/domain.objects/RoleManifest';
import type { RoleRegistryManifest } from '@src/domain.objects/RoleRegistryManifest';

import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  realpathSync,
} from 'node:fs';
import { join } from 'node:path';
import { asRoleLinkFaultLines } from './asRoleLinkFaultLines';
import { asRoleLinkReportLines } from './asRoleLinkReportLines';
import { setRolesLinked } from './setRolesLinked';

describe('setRolesLinked', () => {
  given(
    '[case1] a role with one skills dir, a mech.yml, and a peer that would not link',
    () => {
      const scene = useBeforeAll(async () => {
        const repo = realpathSync(genTempDir({ slug: 'roles-linked' }));
        const pkg = join(repo, 'node_modules', 'rhachet-roles-surfschool');
        for (const path of [
          'readme.md',
          'mech.yml',
          'briefs/tide.md',
          'skills/wax.sh',
          'more/paddle.sh',
        ])
          putSampleFile({ path: join(pkg, path), content: path });

        // a dir where the diver's readme belongs, so its link can't be made
        const roleDir = join(repo, '.agent', 'repo=surfschool', 'role=surfer');
        putSampleFile({
          path: join(roleDir, '..', 'role=diver', 'readme.md', 'mine.txt'),
          content: 'a file a person put there',
        });

        const uriOf = (path: string) => ({ uri: join(pkg, path) });
        const surfer: RoleManifest = {
          slug: 'surfer',
          readme: uriOf('readme.md'),
          briefs: { dirs: uriOf('briefs') },
          skills: { dirs: uriOf('skills') },
          mechFile: uriOf('mech.yml'),
        };
        const registry: RoleRegistryManifest = {
          slug: 'surfschool',
          readme: uriOf('readme.md'),
          roles: [surfer],
        };
        const context = { cwd: repo, gitroot: repo };
        return { pkg, roleDir, uriOf, surfer, registry, context };
      });

      when('[t0] both are linked', () => {
        const result = useThen('it succeeds', async () =>
          setRolesLinked(
            {
              roles: [
                {
                  role: { ...scene.surfer, slug: 'diver' },
                  repo: scene.registry,
                },
                { role: scene.surfer, repo: scene.registry },
              ],
            },
            scene.context,
          ),
        );

        then('the one at fault is told, and the other links', () => {
          expect(result.faults).toHaveLength(1);
          expect(
            asRoleLinkFaultLines({
              faults: [{ ...result.faults[0]!, step: 'link' }],
            })[0],
          ).toEqual(
            '✗ surfschool/diver would not link, so it has the links it had',
          );
          expect(
            readFileSync(join(scene.roleDir, 'skills', 'wax.sh'), 'utf8'),
          ).toEqual('skills/wax.sh');
        });

        then('the tree of the one that linked reads as it always has', () => {
          const [linked] = result.linked;
          expect(
            asRoleLinkReportLines({ linked: linked! }).join('\n'),
          ).toMatchSnapshot();
        });
      });

      when(
        '[t1] the role goes to two skills dirs, and drops its mech.yml',
        () => {
          const result = useThen('it succeeds', async () =>
            setRolesLinked(
              {
                roles: [
                  {
                    role: {
                      ...scene.surfer,
                      skills: {
                        dirs: [scene.uriOf('skills'), scene.uriOf('more')],
                      },
                      mechFile: undefined,
                    },
                    repo: scene.registry,
                  },
                ],
              },
              scene.context,
            ),
          );

          then(
            'skills is a dir of two links, and the package is as it was',
            () => {
              expect(readdirSync(join(scene.roleDir, 'skills')).sort()).toEqual(
                ['more', 'skills'],
              );
              expect(readdirSync(join(scene.pkg, 'skills'))).toEqual([
                'wax.sh',
              ]);
            },
          );

          then('no dead mech.yml is left', () => {
            expect(
              lstatSync(join(scene.roleDir, 'mech.yml'), {
                throwIfNoEntry: false,
              }),
            ).toEqual(undefined);
            expect(
              result.linked[0]!.results.filter(
                ({ status }) => status !== 'unchanged',
              ),
            ).toEqual([
              {
                path: '.agent/repo=surfschool/role=surfer/mech.yml',
                status: 'removed',
              },
              {
                path: '.agent/repo=surfschool/role=surfer/skills/skills',
                status: 'created',
              },
              {
                path: '.agent/repo=surfschool/role=surfer/skills/more',
                status: 'created',
              },
            ]);
          });
        },
      );

      when('[t2] it goes back to one', () => {
        const back = useThen('it succeeds', async () =>
          setRolesLinked(
            { roles: [{ role: scene.surfer, repo: scene.registry }] },
            scene.context,
          ),
        );

        then('skills is one link again, and no leftover stays', () => {
          expect(back.faults).toEqual([]);
          expect(
            lstatSync(join(scene.roleDir, 'skills')).isSymbolicLink(),
          ).toEqual(true);
          expect(existsSync(join(scene.roleDir, 'skills', 'wax.sh'))).toEqual(
            true,
          );
          expect(readdirSync(scene.roleDir).sort()).toEqual([
            'briefs',
            'mech.yml',
            'readme.md',
            'skills',
          ]);
        });
      });
    },
  );
});
