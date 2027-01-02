import { MalfunctionError } from 'helpful-errors';
import { now, sleep, toMillisecondsSinceEpoch } from 'iso-time';
import { given, then, when } from 'test-fns';

import { genSampleMechKeeperBox } from '@src/.test/infra/genSampleMechKeeperBox';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { getOneCgroupOoms } from '@src/infra/cgroup/getOneCgroupOoms';
import { setCgroupEnded } from '@src/infra/cgroup/setCgroupEnded';

import { getAllJournalOomKills } from './getAllJournalOomKills';

// systemd reads all of this person's units at each reload, a second or more where there are many
jest.setTimeout(90_000);

describe('getAllJournalOomKills', () => {
  const sample = genSampleMechKeeperBox({
    slug: 'journal-kills',
    budget: { ram: 'MiB 32', depth: 'TASK 64' },
  });
  beforeAll(() => sample.setup());
  afterAll(() => sample.teardown());
  const ask = () =>
    getAllJournalOomKills({ unit: sample.get().box.slice, most: 5 });

  given('[case1] a slice with one process, which the kernel ends', () => {
    when('[t0] the journal is asked for it', () => {
      then('it tells when', async () => {
        await sample.make();
        expect(ask()).toEqual([]);
        const before = toMillisecondsSinceEpoch(now());
        await sample.start('leak', 'tail /dev/zero');
        await getUntilSo(() => ask().length > 0);
        const [time] = ask();
        if (!time)
          throw new MalfunctionError('the journal has no line of it', {
            slice: sample.get().box.slice,
          });
        expect(toMillisecondsSinceEpoch(time)).toBeGreaterThanOrEqual(before);
      });
    });
  });

  given('[case2] one more, beside a process that stays up', () => {
    when('[t0] the journal is asked, and again once that one is gone', () => {
      then('there is a line only then', async () => {
        await sample.start('kept', 'sleep 300');
        await sample.start('leak', 'tail /dev/zero');
        await getUntilSo(
          () => getOneCgroupOoms({ node: sample.nodeOf() })?.killed === 2,
        );
        await sleep({ milliseconds: 300 });
        expect(ask()).toHaveLength(1);
        setCgroupEnded({ node: sample.nodeOf('kept') });
        await getUntilSo(() => ask().length === 2);
      });
    });
  });
});
