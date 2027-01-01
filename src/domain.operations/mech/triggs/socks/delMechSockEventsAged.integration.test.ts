import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, useThen, when } from 'test-fns';

import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import {
  type MechSockEventAtTrigg,
  MechSockEventRecord,
} from '@src/domain.objects/mech/MechSockEventRecord';

import { utimesSync } from 'node:fs';
import { delMechSockEventsAged } from './delMechSockEventsAged';

const RECIPIENT = { trigg: 'sock://github.events', clone: null } as const;
const NOW = new Date(Date.UTC(2026, 11, 22));
const MIB = 1024 * 1024;

/** a tree of its own, with each event written as many days ago as it says */
const genScene = (
  events: {
    exid: string;
    daysAgo: number;
    status: MechSockEventAtTrigg['status'];
    bytes?: number;
  }[],
) => {
  const tree = genTempDir({ slug: 'sock-aged' });
  events.forEach(({ exid, daysAgo, status, bytes }) => {
    const before = new Set(
      daoMechSockEvent.get
        .files({ tree, ...RECIPIENT })
        .flatMap((file) => [file.path]),
    );
    daoMechSockEvent.set.upsert({
      tree,
      event: new MechSockEventRecord({
        ...RECIPIENT,
        exid,
        kind: null,
        line: 'x'.repeat(bytes ?? 10),
        occurredAt: null,
        observedAt: asIsoTimeStamp(NOW),
        triggs: {
          aaaa1111: { status, tries: 1, cause: null, invocation: null },
        },
        dropped: null,
      }),
    });
    const wroteAt = new Date(NOW.getTime() - daysAgo * 24 * 3600_000);
    daoMechSockEvent.get
      .files({ tree, ...RECIPIENT })
      .filter(({ path }) => !before.has(path))
      .forEach(({ path }) => utimesSync(path, wroteAt, wroteAt));
  });
  return {
    del: () =>
      delMechSockEventsAged(
        { recipient: RECIPIENT },
        {
          cli: { cwd: tree, gitroot: tree },
          places: { tree: { tree, tree8: 'aaaaaaaa' }, runtime: null },
          getNow: () => asIsoTimeStamp(NOW),
        },
      ),
    left: () =>
      daoMechSockEvent.get
        .all({ tree, ...RECIPIENT })
        .flatMap(({ exid }) => [exid])
        .sort(),
  };
};

describe('delMechSockEventsAged', () => {
  given('[case1] events past the age, and one within it', () => {
    const scene = genScene([
      { exid: 'served.old', daysAgo: 31, status: 'served' },
      { exid: 'served.young', daysAgo: 29, status: 'served' },
      { exid: 'kept.old', daysAgo: 400, status: 'kept' },
      { exid: 'failed.old', daysAgo: 400, status: 'failed' },
    ]);
    when('[t0] the aged are let go of, and then looked for again', () => {
      const gone = useThen('it is done twice', async () => {
        const first = await scene.del();
        const left = scene.left();
        const second = await scene.del();
        return { first, left, second };
      });

      then('one that is not done stays, however old [i018]', () => {
        expect(gone.first).toEqual({ count: 1 });
        expect(gone.left).toEqual(['failed.old', 'kept.old', 'served.young']);
      });
      then('a second look finds none', () => {
        expect(gone.second).toEqual({ count: 0 });
      });
    });
  });

  given('[case2] young events, past the size together', () => {
    const scene = genScene([
      { exid: 'served.1', daysAgo: 1, status: 'served', bytes: 6 * MIB },
      { exid: 'served.2', daysAgo: 2, status: 'served', bytes: 3 * MIB },
      { exid: 'served.3', daysAgo: 3, status: 'served', bytes: 3 * MIB },
      { exid: 'kept.4', daysAgo: 4, status: 'kept', bytes: 6 * MIB },
    ]);
    when('[t0] the aged are let go of', () => {
      then('the oldest that is done goes, and the one owed stays', async () => {
        expect(await scene.del()).toEqual({ count: 1 });
        expect(scene.left()).toEqual(['kept.4', 'served.1', 'served.2']);
      });
    });
  });
});
