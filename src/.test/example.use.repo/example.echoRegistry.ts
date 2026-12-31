import { z } from 'zod';

import { Role, RoleRegistry } from '@src/domain.objects';

/**
 * .what = a role with one rigid skill, `echo`
 * .why = the cli commands that read a role's skills need one with a real skill file
 *
 * .note = its skill file and its brief sit in `.agent/` beside this file, and both are looked up
 *   from the cwd. so a test that acts on the skill runs from this dir; one that reads a readme
 *   runs from the repo root, since the readme uris start there
 */
const echoRole = Role.build({
  slug: 'echoer',
  name: 'Echoer',
  purpose: 'repeat things',
  readme: { uri: 'src/.test/example.use.repo/readme.role.md' },
  traits: [],
  skills: {
    rigid: {
      echo: {
        input: z.object({ ask: z.string(), output: z.string().optional() }),
        output: z.object({ echoed: z.string() }),
      },
    },
    dirs: [],
  },
  briefs: { dirs: [] },
});

export const EXAMPLE_REGISTRY = new RoleRegistry({
  slug: 'echo',
  readme: { uri: 'src/.test/example.use.repo/readme.registry.md' },
  roles: [echoRole],
});
