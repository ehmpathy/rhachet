import { ConstraintError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { getOneCgroupDelegated } from '@src/infra/cgroup/getOneCgroupDelegated';

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { accessSync, constants } from 'node:fs';
import { join } from 'node:path';

describe('getOneCgroupDelegated', () => {
  given('[case1] a process of this person, below its own service', () => {
    when('[t0] it is asked', () => {
      then('its root is there, may be written, and can limit', () => {
        const found = getOneCgroupDelegated({ pid: process.pid });
        if (found.root === null)
          throw new ConstraintError(
            'this test needs a user manager, and this process is below none',
            {
              why: found.why,
              hint: 'run it where `systemctl --user` answers: loginctl enable-linger',
            },
          );
        expect(found.root).toMatch(
          new RegExp(`/user@${process.getuid!()}\\.service$`),
        );
        expect(found.node.startsWith(`${found.root}/`)).toEqual(true);
        for (const one of ['cpu', 'memory', 'pids'])
          expect(found.controllers).toContain(one);
        accessSync(join(found.root, 'cgroup.procs'), constants.W_OK);
      });
    });
  });

  given('[case2] a process below no user manager', () => {
    when('[t0] the first process of the box is asked', () => {
      then('there is none, and it says why', () => {
        expect(getOneCgroupDelegated({ pid: 1 })).toEqual({
          root: null,
          why: 'no-user-manager',
        });
      });
    });
  });

  given('[case3] a process that is gone', () => {
    when('[t0] it is asked', () => {
      then('there is none, and it says why', async () => {
        const child = spawn('true', [], { stdio: 'ignore' });
        await once(child, 'exit');
        expect(getOneCgroupDelegated({ pid: child.pid! })).toEqual({
          root: null,
          why: 'no-tree',
        });
      });
    });
  });
});
