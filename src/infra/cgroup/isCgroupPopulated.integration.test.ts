import { genTempDir, given, then, when } from 'test-fns';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isCgroupPopulated } from './isCgroupPopulated';

describe('isCgroupPopulated', () => {
  given('[case1] a node with an events file', () => {
    const node = genTempDir({ slug: 'cgroup-node' });
    const file = join(node, 'cgroup.events');

    when('[t0] the kernel says populated 1', () => {
      then('it is populated', () => {
        writeFileSync(file, 'populated 1\nfrozen 0\n');
        expect(isCgroupPopulated({ node })).toEqual(true);
      });
    });

    when('[t1] the kernel says populated 0', () => {
      then('it is not populated', () => {
        writeFileSync(file, 'populated 0\nfrozen 1\n');
        expect(isCgroupPopulated({ node })).toEqual(false);
      });
    });
  });

  given('[case2] a node that is not there', () => {
    const node = genTempDir({ slug: 'cgroup-node' });

    when('[t0] it is asked', () => {
      then('it has no line, so it is not populated', () => {
        expect(isCgroupPopulated({ node: join(node, 'absent') })).toEqual(
          false,
        );
      });
    });
  });
});
