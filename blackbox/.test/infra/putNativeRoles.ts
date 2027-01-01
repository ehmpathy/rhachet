import * as fs from 'node:fs/promises';
import * as path from 'node:path';

/**
 * .what = a native `.this` role in a test repo, with one always brief
 * .why = the no-manifest ambient set names `.this/any` alone of the native roles, so a test
 *        that needs a native role beside it writes its own
 */
const putNativeRole = async (input: {
  repo: string;
  slug: string;
  brief: string;
  body: string;
}): Promise<void> => {
  const roleDir = path.join(input.repo, '.agent', 'repo=.this', `role=${input.slug}`);
  await fs.mkdir(path.join(roleDir, 'briefs'), { recursive: true });
  await fs.writeFile(path.join(roleDir, 'readme.md'), `# ${input.slug}, native\n`);
  await fs.writeFile(
    path.join(roleDir, 'boot.yml'),
    `always:\n  briefs:\n    say:\n      - briefs/${input.brief}\n`,
  );
  await fs.writeFile(path.join(roleDir, 'briefs', input.brief), input.body);
};

/**
 * .what = the native `.this/any` role, the one native role the ambient set names
 */
export const putNativeRoleAny = async (input: { repo: string }): Promise<void> =>
  putNativeRole({
    repo: input.repo,
    slug: 'any',
    brief: 'rule.require.whistle.md',
    body: 'native: blow the whistle\n',
  });

/**
 * .what = a native `.this` role no one names ambient: `side`
 */
export const putNativeRoleSide = async (input: { repo: string }): Promise<void> =>
  putNativeRole({
    repo: input.repo,
    slug: 'side',
    brief: 'rule.require.sidestep.md',
    body: 'native: sidestep the crowd\n',
  });

/**
 * .what = a native `.this` role of the slug `surfer`, which a linked package also ships
 * .why = the shape of a lens that shares a slug with a package role: the ambient set must pin
 *        the package role by `repo/role`, or a bare slug would re-admit the native one
 */
export const putNativeRoleSurfer = async (input: { repo: string }): Promise<void> =>
  putNativeRole({
    repo: input.repo,
    slug: 'surfer',
    brief: 'rule.require.local-break.md',
    body: 'native: surf the local break\n',
  });

/**
 * .what = the boot.md of one declared actor, by its slug
 */
export const getActorBootMdBySlug = (input: {
  repo: string;
  slug: string;
}): Promise<string> =>
  fs.readFile(
    path.join(
      input.repo,
      '.agent',
      '.actors',
      `actor.via.slug=${input.slug}`,
      'brain',
      '.claude',
      'boot.md',
    ),
    'utf-8',
  );

/**
 * .what = every boot.md under every actor dir of a test repo, joined
 * .why = a test asks whether a role boots in any actor, whichever actor dir the enroll made
 * .note = each boot leads with its actor dir name, the hash masked, so a snapshot says whose boot is whose
 */
export const getAllActorBootMds = async (input: { repo: string }): Promise<string> => {
  const dirActors = path.join(input.repo, '.agent', '.actors');
  const names = (await fs.readdir(dirActors)).sort();
  const boots = await Promise.all(
    Array.from(names, async (name) => {
      const boot = await fs
        .readFile(path.join(dirActors, name, 'brain', '.claude', 'boot.md'), 'utf-8')
        .catch((error: NodeJS.ErrnoException) => {
          // an entry that is no actor dir has no boot.md; any other fault fails loud
          if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return '';
          throw error;
        });
      if (boot === '') return '';
      return `=== ${name.replace(/hash=[0-9a-f]+/, 'hash=<hash>')} ===\n${boot}`;
    }),
  );
  return boots.filter((boot) => boot !== '').join('\n');
};
