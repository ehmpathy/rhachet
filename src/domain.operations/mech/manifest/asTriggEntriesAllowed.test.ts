import type { RoleTrigg } from '@src/domain.objects/RoleTrigg';

import { asTriggEntriesAllowed } from './asTriggEntriesAllowed';

const asCron = (
  period: string,
): Pick<RoleTrigg, 'kind' | 'source'> & { id: string } => ({
  id: period,
  kind: 'cron',
  source: `rhx get cron://${period} --output echo`,
});
const HOOK: Pick<RoleTrigg, 'kind' | 'source'> & { id: string } = {
  id: 'hook',
  kind: 'hook',
  source: 'hook://brain.onTool',
};
const ENTRIES = [asCron('PT1H'), asCron('PT3H'), HOOK, asCron('PT1H')];

const CASES: { description: string; bans: string[]; allowed: string[] }[] = [
  {
    description: 'no bans: the list as it was',
    bans: [],
    allowed: ['PT1H', 'PT3H', 'hook', 'PT1H'],
  },
  {
    description: 'a ban of one period: each entry on it is out, no other is',
    bans: ['cron://PT1H'],
    allowed: ['PT3H', 'hook'],
  },
  {
    description: 'a ban of a hook',
    bans: ['hook://brain.onTool'],
    allowed: ['PT1H', 'PT3H', 'PT1H'],
  },
  {
    description: 'a ban of a trigg no one is on',
    bans: ['hook://brain.onStop'],
    allowed: ['PT1H', 'PT3H', 'hook', 'PT1H'],
  },
];

describe('asTriggEntriesAllowed', () => {
  CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const { allowed, leftOut } = asTriggEntriesAllowed({
        entries: ENTRIES,
        bans: Array.from(thisCase.bans, (source) => ({
          source,
          reason: `not ${source}`,
        })),
      });
      expect(allowed.flatMap((one) => [one.id])).toEqual(thisCase.allowed);
      expect(leftOut).toHaveLength(ENTRIES.length - allowed.length);
      for (const { reason } of leftOut)
        expect(reason).toEqual(`not ${thisCase.bans[0]}`);
    }),
  );
});
