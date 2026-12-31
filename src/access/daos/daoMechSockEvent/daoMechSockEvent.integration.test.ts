import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import { MechSockEventRecord } from '@src/domain.objects/mech/MechSockEventRecord';

import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { daoMechSockEvent, MECH_SOCKS_DIR } from './index';

const ref = { trigg: 'sock://github.events' as const, clone: null };
const genEvent = (
  exid: string,
  status: 'kept' | 'served' | 'failed',
): MechSockEventRecord =>
  new MechSockEventRecord({
    ...ref,
    exid,
    kind: null,
    line: JSON.stringify({ exid, body: null }),
    occurredAt: asIsoTimeStamp('2026-12-31T06:00:00Z'),
    observedAt: asIsoTimeStamp('2026-12-31T06:00:00Z'),
    triggs: { aaaaaaaa: { status, tries: 0, cause: null, invocation: null } },
    dropped: null,
  });

describe('daoMechSockEvent', () => {
  given('[case1] a worktree with a sock', () => {
    const tree = genTempDir({ slug: 'dao-sock-event' });
    const of = { tree, ...ref };
    const dir = join(tree, MECH_SOCKS_DIR, 'github.events.ledger');

    when('[t0] an event lands', () => {
      then('it is there whole, and is open', () => {
        const event = genEvent('gh:1', 'kept');
        expect(daoMechSockEvent.genDraft({ tree, event }).land()).toEqual(
          'landed',
        );
        expect(daoMechSockEvent.get.one({ ...of, exid: 'gh:1' })).toEqual(
          event,
        );
        expect(daoMechSockEvent.get.open(of).events).toEqual([event]);
        expect(
          daoMechSockEvent.get.recipientsOpen({ tree, trigg: null }),
        ).toEqual([ref]);
      });
      then('the same exid once more is refused, and the first stands', () => {
        const event = genEvent('gh:1', 'failed');
        const draft = daoMechSockEvent.genDraft({ tree, event });
        expect(draft.land()).toEqual('taken');
        draft.drop();
        expect(
          daoMechSockEvent.get.one({ ...of, exid: 'gh:1' })?.triggs.aaaaaaaa
            ?.status,
        ).toEqual('kept');
      });
    });

    when('[t1] it is served, and then one is given up on', () => {
      then('the first is no more open, the second is', () => {
        daoMechSockEvent.set.upsert({
          tree,
          event: genEvent('gh:1', 'served'),
        });
        expect(daoMechSockEvent.get.open(of).events).toEqual([]);
        expect(
          daoMechSockEvent.get.recipientsOpen({ tree, trigg: ref.trigg }),
        ).toEqual([]);
        daoMechSockEvent.set.upsert({
          tree,
          event: genEvent('gh:2', 'failed'),
        });
        expect(daoMechSockEvent.get.open(of).events).toHaveLength(1);
        expect(daoMechSockEvent.get.all(of)).toHaveLength(2);
      });
    });

    when('[t2] a crash left a name with no event', () => {
      then('it is told apart, by its path', () => {
        const path = join(dir, 'tree.open', 'gh%3A9');
        writeFileSync(path, '');
        const { events, stale } = daoMechSockEvent.get.open(of);
        expect(events).toHaveLength(1);
        expect(stale).toEqual([path]);
      });
    });

    when('[t3] its count is set, and then broken', () => {
      then('the second reads as none', () => {
        const count = { minute: 5, events: 2, bytes: 90 };
        daoMechSockEvent.count.set({ ...of, count });
        expect(daoMechSockEvent.count.get(of)).toEqual(count);
        writeFileSync(join(dir, 'tree.count'), 'tide\n');
        expect(daoMechSockEvent.count.get(of)).toEqual(null);
      });
    });

    when('[t4] one is taken away', () => {
      then('naught of it is left', () => {
        daoMechSockEvent.del({ ...of, exid: 'gh:2' });
        expect(existsSync(join(dir, 'tree', 'gh%3A2.json'))).toEqual(false);
        expect(existsSync(join(dir, 'tree.open', 'gh%3A2'))).toEqual(false);
      });
    });
  });
});
