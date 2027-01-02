import { asMechSettlerSaid } from './asMechSettlerSaid';

const SKILL = 'skill://repo=a/role=b/skill=c';

// `what_is_handed_back_is_no_text_for_a_person`, in the gate's `settle.rs`, has the same words
const TEST_CASES: {
  description: string;
  given: Parameters<typeof asMechSettlerSaid>[0];
  expect: string;
}[] = [
  {
    description: 'a text, and a box to shut with a ledger to trim',
    given: {
      text: 'ended at its budget\n',
      handed: { keepers: [SKILL], ledger: 'due' },
    },
    expect: `ended at its budget\n\0kills\t${SKILL}\nledger\n`,
  },
  {
    description: 'a text alone',
    given: {
      text: 'all of it\n',
      handed: { keepers: [], ledger: 'not-due' },
    },
    expect: 'all of it\n',
  },
  {
    description: 'no text, and a ledger to trim',
    given: { text: '', handed: { keepers: [], ledger: 'due' } },
    expect: '\0ledger\n',
  },
];

describe('asMechSettlerSaid', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asMechSettlerSaid(thisCase.given)).toEqual(thisCase.expect);
    });
});
