import type { RoleTrigg } from '@src/domain.objects/RoleTrigg';

import { asTriggsAllowed } from './asTriggsAllowed';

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
const TRIGGS = [asCron('PT1H'), asCron('PT3H'), HOOK, asCron('PT1H')];

const CASES: { description: string; bans: string[]; allowed: string[] }[] = [
  {
    description: 'no bans: the list as it was',
    bans: [],
    allowed: ['PT1H', 'PT3H', 'hook', 'PT1H'],
  },
  {
    description: 'a ban of one period: each trigg on it is out, no other is',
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

describe('asTriggsAllowed', () => {
  CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const { allowed, leftOut } = asTriggsAllowed({
        triggs: TRIGGS,
        bans: Array.from(thisCase.bans, (source) => ({
          source,
          reason: `not ${source}`,
        })),
      });
      expect(allowed.flatMap((one) => [one.id])).toEqual(thisCase.allowed);
      expect(leftOut).toHaveLength(TRIGGS.length - allowed.length);
      for (const { reason } of leftOut)
        expect(reason).toEqual(`not ${thisCase.bans[0]}`);
    }),
  );
});
