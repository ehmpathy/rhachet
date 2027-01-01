import { asIsoTimeStamp } from 'iso-time';

import { asMechKeeperEndedText } from './asMechKeeperEndedText';

const SKILL = 'skill://repo=.this/role=any/skill=tide.feed';

const CASES = [
  {
    description: 'the role was at its sum',
    given: { cause: 'role-spent' },
    says: ['since the role .this/any was at its budget.sum of iron.ram.size'],
  },
  {
    description: 'the repo was at its sum',
    given: { cause: 'repo-spent' },
    says: ['since this repo was at its budget.sum of iron.ram.size'],
  },
  {
    description: 'the box ran out of ram, with no limit of ours',
    given: { cause: 'host-kill' },
    says: ['since this box ran out of ram', 'by its own iron.ram.size'],
  },
] as const;

describe('asMechKeeperEndedText', () => {
  CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const occurredAt = asIsoTimeStamp('2026-12-29T14:00:00.000Z');
      const text = asMechKeeperEndedText({
        skill: SKILL,
        occurredAt,
        ...thisCase.given,
      });
      for (const says of thisCase.says) expect(text).toContain(says);
      expect(text).toContain('strike = none, since tide.feed was not at fault');
      expect(text).toContain(`at = ${occurredAt}`);
      expect(text.replace(occurredAt, '__TIME__')).toMatchSnapshot();
    }),
  );
});
