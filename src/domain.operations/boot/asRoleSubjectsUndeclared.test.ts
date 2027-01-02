import { genSampleBootSpecSubjected } from '@src/.test/assets/genSampleBootSpecSubjected';
import { RoleBootSpecSimplified } from '@src/domain.objects/RoleBootSpec';

import { asRoleSubjectsUndeclared } from './asRoleSubjectsUndeclared';

const SUBJECTED = genSampleBootSpecSubjected({
  subjects: ['code.prod', 'flow'],
  shedAlways: [],
});
const SIMPLE = new RoleBootSpecSimplified({
  mode: 'simple',
  budget: null,
  briefs: null,
  skills: null,
});

const TEST_CASES: {
  description: string;
  given: Parameters<typeof asRoleSubjectsUndeclared>[0];
  expect: string[];
}[] = [
  {
    description: 'each is declared',
    given: { subjects: ['flow'], config: SUBJECTED },
    expect: [],
  },
  {
    description: 'one is not',
    given: { subjects: ['flow', 'gone'], config: SUBJECTED },
    expect: ['gone'],
  },
  {
    description: 'a role in simple mode declares none',
    given: { subjects: ['flow'], config: SIMPLE },
    expect: ['flow'],
  },
  {
    description: 'a role with no spec declares none',
    given: { subjects: ['flow'], config: null },
    expect: ['flow'],
  },
  {
    description: 'the whole role asks for none',
    given: { subjects: null, config: null },
    expect: [],
  },
];

describe('asRoleSubjectsUndeclared', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asRoleSubjectsUndeclared(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
