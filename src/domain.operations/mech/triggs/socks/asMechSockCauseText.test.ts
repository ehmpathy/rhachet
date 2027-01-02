import type { MechSockTriggCause } from '@src/domain.objects/mech/MechSockEventRecord';

import { asMechSockCauseText } from './asMechSockCauseText';

const CAUSES: MechSockTriggCause[] = [
  'skill-full',
  'role-full',
  'repo-full',
  'quarantined',
  'keeper-in-fence',
  'unknown',
  'role-spent',
  'repo-spent',
  'box-kill',
  'interrupted',
  'timedout',
  'lost',
  'last-invocation-alive',
  'unseen',
  'no-recipient',
  'trigg-gone',
  'time.wall',
];

describe('asMechSockCauseText', () => {
  test('each cause is said in words, and never by its slug', () => {
    const said = CAUSES.flatMap((cause) => [
      `${cause} → ${asMechSockCauseText({ cause })}`,
    ]);
    for (const cause of CAUSES.filter((one) => one.includes('-')))
      expect(asMechSockCauseText({ cause })).not.toContain(cause);
    expect(said.join('\n')).toMatchSnapshot();
  });

  test('an exit says itself', () => {
    expect(asMechSockCauseText({ cause: 'exit 2' })).toEqual('exit 2');
  });

  test('a key of a budget is one that it broke', () => {
    expect(asMechSockCauseText({ cause: 'iron.ram.size' })).toEqual(
      'it broke its iron.ram.size',
    );
  });
});
