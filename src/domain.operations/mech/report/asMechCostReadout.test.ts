import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asMechCostReadout } from './asMechCostReadout';
import { asMechCostReport } from './asMechCostReport';
import { genMechCostTally } from './genMechCostTally';

/** what `cost` says of one invocation of that skill, by that command, on a stop */
const getSaid = (invoked: { skill: string; invoke: string }): string => {
  const tally = genMechCostTally();
  tally.add(
    genSampleMechRecord({
      at: '14:00',
      invoked: { ...invoked, trigg: 'hook://brain.onStop' },
    }),
  );
  const mechs = asMechCostReport({
    tallied: tally.get(),
    chosen: [],
    keepers: [],
    boxes: [],
    disksUnkept: [],
  });
  const nodes = asMechCostReadout(
    { cost: { mechs, sums: [] } },
    { gitroot: '/a/tree' },
  );
  return asTreeNodeLines({ nodes, indent: '' }).join('\n');
};

describe('asMechCostReadout', () => {
  test('a hook that a hash names has its command beside it', () => {
    expect(
      getSaid({
        skill: 'shell://repo=.this/role=any/call=0a1b2c3d',
        invoke: 'rhx roles cost --all',
      }),
    ).toContain('its call = rhx roles cost --all');
  });

  test('a skill says by itself what it runs', () => {
    expect(
      getSaid({
        skill: 'skill://repo=.this/role=any/skill=say.hello',
        invoke: 'rhx say.hello',
      }),
    ).not.toContain('its call');
  });
});
