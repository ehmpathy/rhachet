import { genMechSockWalk, type MechSockWent } from './genMechSockWalk';

const TRIES_MOST = 3;

/** how many events one invocation takes */
const LIMIT = 1_000;

/**
 * a skill that fails on each batch with a bad event in it, and the events it is owed, wake after wake
 */
const genSampleOwed = (input: { count: number }) => {
  const tries: Record<string, number> = {};
  const add = (exid: string): void => {
    tries[exid] = 0;
  };
  for (let n = 0; n < input.count; n += 1) add(`e${n}`);
  const failed: string[] = [];
  const served: string[] = [];

  /** one batch of one wake: how many invocations, how many of them may strike, and how it ended */
  const wake = (isBad: (exid: string) => boolean) => {
    const walk = genMechSockWalk({
      events: Object.keys(tries)
        .slice(0, LIMIT)
        .flatMap((exid) => [
          {
            exid,
            left:
              (tries[exid] ?? 0) + 1 >= TRIES_MOST
                ? ('last' as const)
                : ('more' as const),
          },
        ]),
    });
    let went: MechSockWent | undefined;
    const run: string[] = [];
    const spent: string[] = [];
    for (;;) {
      const step = walk.next(went);
      if (step.done)
        return {
          runs: run.length,
          strikes: run.filter((word) => word === 'yes').length,
          end: step.value,
          spentTwice: spent.filter((exid, at) => spent.indexOf(exid) !== at),
        };
      const { value } = step;
      went = undefined;
      if (value.do === 'run') {
        run.push(value.strikes);
        went = value.exids.some(isBad) ? 'bad' : 'well';
        if (went === 'well')
          for (const exid of value.exids) {
            served.push(exid);
            delete tries[exid];
          }
      }
      if (value.do === 'spend')
        for (const exid of value.exids) {
          spent.push(exid);
          tries[exid] = (tries[exid] ?? 0) + 1;
          if ((tries[exid] ?? 0) < TRIES_MOST) continue;
          failed.push(exid);
          delete tries[exid];
        }
    }
  };
  return { wake, add, failed, served, left: () => Object.keys(tries) };
};

const all = (): boolean => true;
const none = (): boolean => false;

describe('genMechSockWalk', () => {
  it('should take one invocation for a batch that is well', () => {
    const owed = genSampleOwed({ count: 100 });
    expect(owed.wake(none)).toMatchObject({ runs: 1, strikes: 0, end: 'done' });
    expect(owed.served).toHaveLength(100);
  });

  it('should have one bad event of one try thrice, and strike at the last alone', () => {
    const owed = genSampleOwed({ count: 1 });
    expect(owed.wake(all)).toMatchObject({ runs: 1, strikes: 0, end: 'done' });
    expect(owed.wake(all)).toMatchObject({ runs: 1, strikes: 0, end: 'done' });
    expect(owed.failed).toEqual([]);
    expect(owed.wake(all)).toMatchObject({ runs: 1, strikes: 1, end: 'done' });
    expect(owed.failed).toEqual(['e0']);
  });

  it('should find one bad line in a thousand by 31 invocations', () => {
    const owed = genSampleOwed({ count: 1_000 });
    const isBad = (exid: string): boolean => exid === 'e437';
    expect(owed.wake(isBad)).toMatchObject({ runs: 31, end: 'done' });
    expect(owed.left()).toEqual(['e437']);
    expect(owed.served).toHaveLength(999);
    owed.wake(isBad);
    expect(owed.failed).toEqual([]);
    owed.wake(isBad);
    expect(owed.failed).toEqual(['e437']);
  });

  it('should cost an outage of a thousand 11, 11, and then 31, and give up on ten', () => {
    const owed = genSampleOwed({ count: 1_000 });
    expect(owed.wake(all)).toMatchObject({ runs: 11, end: 'outage' });
    owed.add('new1');
    expect(owed.wake(all)).toMatchObject({ runs: 11, end: 'outage' });
    owed.add('new2');
    expect(owed.wake(all)).toMatchObject({ runs: 31, end: 'outage' });
    expect(owed.failed).toHaveLength(10);
    expect(owed.wake(all)).toMatchObject({ runs: 31, end: 'outage' });
    expect(owed.failed).toHaveLength(20);
    expect(owed.wake(none)).toMatchObject({ runs: 1 });
    expect(owed.served).toHaveLength(1_002 - 20);
    expect(owed.left()).toEqual([]);
  });

  it('should cost an outage of a hundred 11, 11, and then 21', () => {
    const owed = genSampleOwed({ count: 100 });
    expect(owed.wake(all).runs).toEqual(11);
    expect(owed.wake(all).runs).toEqual(11);
    expect(owed.wake(all)).toMatchObject({ runs: 21, end: 'outage' });
    expect(owed.failed).toHaveLength(10);
  });

  it('should give up on the bad ones alone where they are spread out', () => {
    const owed = genSampleOwed({ count: 1_000 });
    const isBad = (exid: string): boolean => Number(exid.slice(1)) % 83 === 7;
    for (const _ of [1, 2, 3]) owed.wake(isBad);
    expect(owed.failed).toHaveLength(12);
    expect(owed.failed.every(isBad)).toEqual(true);
    expect(owed.served).toHaveLength(988);
  });

  it('should come to its end, and spend one try per event at most, whatever goes badly', () => {
    for (const count of [2, 3, 9, 10, 11, 19, 57, 101])
      for (const every of [1, 2, 3, 7, 10, 23]) {
        const owed = genSampleOwed({ count });
        for (let n = 0; n < 40 && owed.left().length > 0; n += 1) {
          const { spentTwice, runs } = owed.wake(
            (exid) => Number(exid.slice(1)) % every === 0,
          );
          expect(spentTwice).toEqual([]);
          expect(runs).toBeLessThanOrEqual(3 * count + 1);
        }
        expect(owed.left()).toEqual([]);
        expect(owed.failed).toHaveLength(Math.ceil(count / every));
      }
  });
});
