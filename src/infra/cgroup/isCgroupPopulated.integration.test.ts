import { genTempDir } from 'test-fns';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isCgroupPopulated } from './isCgroupPopulated';

describe('isCgroupPopulated', () => {
  const node = genTempDir({ slug: 'cgroup-node' });

  it('reads the line of the kernel, and a node that is not there has none', () => {
    const file = join(node, 'cgroup.events');
    writeFileSync(file, 'populated 1\nfrozen 0\n');
    expect(isCgroupPopulated({ node })).toEqual(true);
    writeFileSync(file, 'populated 0\nfrozen 1\n');
    expect(isCgroupPopulated({ node })).toEqual(false);
    expect(isCgroupPopulated({ node: join(node, 'absent') })).toEqual(false);
  });
});
