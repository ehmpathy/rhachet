import { asIsoTimeStamp } from 'iso-time';

import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
import { asClockTimesMasked } from '@src/.test/infra/asClockTimesMasked';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asMechCostReadout } from './asMechCostReadout';
import { asMechCostReport } from './asMechCostReport';
import { asMechStatisticsReadout } from './asMechStatisticsReadout';
import { genMechCostTally } from './genMechCostTally';
import { genMechWatchTally } from './genMechWatchTally';

const WAX = 'skill://repo=surfschool/role=surfer/skill=wax.board';

describe('what a report says of a keeper', () => {
  test('cost: a disk key that was taken out is told by that keeper', () => {
    const tally = genMechCostTally();
    tally.add(genSampleMechRecord({ at: '14:00' }));
    const mechs = asMechCostReport({
      tallied: tally.get(),
      chosen: [],
      keepers: [{ skill: WAX, reason: 'the wax stays warm' }],
      boxes: [],
      disksUnkept: [{ skill: WAX, key: 'iron.disk.size' }],
    });
    const nodes = asMechCostReadout(
      { cost: { mechs, sums: [] } },
      { gitroot: '/a/tree' },
    );
    const said = asTreeNodeLines({ nodes, indent: '' }).join('\n');
    expect(said).toContain(
      "iron.disk.size of its package isn't kept, since keepers take no disk limit yet",
    );
    expect(said).toMatchSnapshot();
  });

  test('statistics: one that is up is in its sum, where no one invoked it in the span', () => {
    const nodes = asMechStatisticsReadout({
      by: 'skill',
      scope: 'tree',
      now: asIsoTimeStamp('2026-12-29T14:00:00.000Z'),
      statistics: {
        alive: [],
        ranked: [],
        keptUp: [{ skill: WAX, time: { cpu: 'PT10S' } }],
        filled: [
          {
            owner: { kind: 'repo' },
            ran: [],
            keptUp: [{ skill: WAX, ram: 880 * 1024 ** 2 }],
            dirs: [],
          },
        ],
        watch: genMechWatchTally().get({ cores: 1, span: 'PT24H' }),
      },
    });
    const said = asTreeNodeLines({ nodes, indent: '' }).join('\n');
    expect(said).toContain(`${WAX} · keeper, up now · ram MiB 880 in its box`);
    expect(said).not.toContain('the most cpu first');
    expect(said).toMatchSnapshot();
  });

  test('statistics: who is alive is a block of its own, with since when, or not', () => {
    const one = {
      slug: 'a-tick-1',
      skill: WAX,
      trigg: 'call',
      invoke: null,
      trigg8: null,
      clone: null,
    };
    const nodes = asMechStatisticsReadout({
      by: 'skill',
      scope: 'grove',
      now: asIsoTimeStamp('2026-12-29T14:00:00.000Z'),
      statistics: {
        alive: [
          {
            ...one,
            tree: '/a/tree',
            since: asIsoTimeStamp('2026-12-29T13:00:00.000Z'),
          },
          { ...one, trigg: 'cron://PT1H', tree: '/a/peer', since: null },
        ],
        ranked: [],
        keptUp: [],
        filled: [],
        watch: genMechWatchTally().get({ cores: 1, span: 'PT24H' }),
      },
    });
    const said = asTreeNodeLines({ nodes, indent: '' }).join('\n');
    expect(said).toContain('alive now, and on no record yet, the oldest first');
    expect(said).toContain(
      `${WAX} · call · alive since 2026-12-29T13:00:00Z, 1h`,
    );
    expect(said).toContain(`${WAX} · cron://PT1H · alive now · in /a/peer`);
    expect(asClockTimesMasked(said)).toMatchSnapshot();
  });
});
