import type { IsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asClockTimesMasked } from '@src/.test/infra/asClockTimesMasked';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asMechTriggsReadout } from './asMechTriggsReadout';
import type { MechTriggSeen } from './getAllMechTriggsSeen';

const NOW = '2026-12-29T15:12:00.000Z' as IsoTimeStamp;
const ADDRESS = 'cron://P1W';
const SKILL = 'skill://repo=.this/role=any/skill=tide.log';

/** one skill on the address that is at it now, from each time given */
const seenAlive = (sinces: (IsoTimeStamp | null)[]): MechTriggSeen => ({
  kind: 'by-hand',
  run: { skill: SKILL, trigg: ADDRESS, invoke: null },
  last: null,
  quarantines: [],
  alive: sinces.flatMap((since, index) => [
    {
      slug: `a-${index}`,
      skill: SKILL,
      trigg: ADDRESS,
      invoke: null,
      trigg8: null,
      clone: null,
      since,
    },
  ]),
});

const asText = (seen: MechTriggSeen[]): string =>
  asClockTimesMasked(
    asTreeNodeLines({
      nodes: asMechTriggsReadout({
        address: ADDRESS,
        seen,
        tree: '/a/tree',
        now: NOW,
      }),
      indent: '',
    }).join('\n'),
  );

describe('asMechTriggsReadout', () => {
  given('[case1] a skill of a cron that is alive now', () => {
    when('[t0] one is at it, and its start is known', () => {
      then('the line says since when, and for how long', () => {
        const since = '2026-12-29T12:00:00.000Z' as IsoTimeStamp;
        expect(asText([seenAlive([since])])).toMatchSnapshot();
      });
    });

    when('[t1] two are at it', () => {
      then('the line counts them, and dates the oldest', () => {
        const old = '2026-12-29T12:00:00.000Z' as IsoTimeStamp;
        const late = '2026-12-29T13:30:00.000Z' as IsoTimeStamp;
        expect(asText([seenAlive([old, late])])).toMatchSnapshot();
      });
    });

    when('[t2] one is at it, and its start is not known', () => {
      then('the line says alive now, and no more', () => {
        expect(asText([seenAlive([null])])).toMatchSnapshot();
      });
    });
  });
});
