import { asIsoTimeStamp } from 'iso-time';

import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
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
    expect(asTreeNodeLines({ nodes, indent: '' }).join('\n')).toContain(
      "iron.disk.size of its package isn't kept, since keepers take no disk limit yet",
    );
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
  });
});
