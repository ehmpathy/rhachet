import { given, then, when } from 'test-fns';

import type { HasRepo } from '@src/domain.objects/HasRepo';
import { Role } from '@src/domain.objects/Role';
import type { RoleHooksOnBrain } from '@src/domain.objects/RoleHooksOnBrain';

import { asBrainHooksOfRole } from './asBrainHooksOfRole';

const genSurfer = (onBrain?: RoleHooksOnBrain): HasRepo<Role> => ({
  ...new Role({
    slug: 'surfer',
    name: 'Surfer',
    purpose: 'surf',
    readme: { uri: 'readme.md' },
    traits: [],
    skills: { dirs: [], refs: [] },
    briefs: { dirs: [] },
    ...(onBrain && { hooks: { onBrain } }),
  }),
  repo: 'surfschool',
});

describe('asBrainHooksOfRole', () => {
  given('[case1] a role with no hooks', () => {
    when('[t0] its hooks are read', () => {
      then('there are none', () => {
        expect(asBrainHooksOfRole({ role: genSurfer() })).toEqual([]);
      });
    });
  });

  given('[case2] a role with a hook on each of two events', () => {
    const role = genSurfer({
      onTool: [
        {
          command: 'rhx reef.guard',
          timeout: 'PT5S',
          filter: { what: 'Bash', when: 'before' },
          form: 'triggs',
        },
      ],
      onStop: [{ command: 'rhx tide.log', timeout: 'PT9S' }],
    });

    when('[t0] its hooks are read', () => {
      const hooks = asBrainHooksOfRole({ role });

      then('each has the role as its author, and the event it is on', () => {
        expect(hooks.flatMap((hook) => [[hook.event, hook.author]])).toEqual([
          ['onTool', 'repo=surfschool/role=surfer'],
          ['onStop', 'repo=surfschool/role=surfer'],
        ]);
      });

      then(
        'the form is carried where the role set one, and left out where not',
        () => {
          expect(hooks[0]).toMatchObject({
            command: 'rhx reef.guard',
            timeout: 'PT5S',
            filter: { what: 'Bash', when: 'before' },
            form: 'triggs',
          });
          expect(hooks[1]?.form).toBeUndefined();
        },
      );
    });
  });
});
