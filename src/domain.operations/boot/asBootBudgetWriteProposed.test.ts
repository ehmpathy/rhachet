import { given, then } from 'test-fns';

import { asBootBudgetWriteProposed } from './asBootBudgetWriteProposed';

const TEST_CASES = [
  {
    description: 'a Write sets the text, present on disk or not',
    given: { tool: 'Write', toolInput: { content: 'new' }, current: null },
    expect: 'new',
  },
  {
    description: 'a Write with no string content cannot apply',
    given: { tool: 'Write', toolInput: { content: 7 }, current: 'old' },
    expect: null,
  },
  {
    description: 'an Edit replaces the first match',
    given: {
      tool: 'Edit',
      toolInput: { old_string: 'a', new_string: 'b' },
      current: 'a a',
    },
    expect: 'b a',
  },
  {
    description: 'an Edit under replace_all replaces every match',
    given: {
      tool: 'Edit',
      toolInput: { old_string: 'a', new_string: 'b', replace_all: true },
      current: 'a a',
    },
    expect: 'b b',
  },
  {
    description:
      'an Edit keeps a $& in its replacement literal, as the tool writes it',
    given: {
      tool: 'Edit',
      toolInput: { old_string: 'x', new_string: '$&$&' },
      current: 'x',
    },
    expect: '$&$&',
  },
  {
    description: 'an Edit whose old text is absent cannot apply',
    given: {
      tool: 'Edit',
      toolInput: { old_string: 'zz', new_string: 'b' },
      current: 'a',
    },
    expect: null,
  },
  {
    description: 'an Edit of a file absent from disk cannot apply',
    given: {
      tool: 'Edit',
      toolInput: { old_string: 'a', new_string: 'b' },
      current: null,
    },
    expect: null,
  },
  {
    description: 'a MultiEdit applies each edit in order',
    given: {
      tool: 'MultiEdit',
      toolInput: {
        edits: [
          { old_string: 'a', new_string: 'b' },
          { old_string: 'b', new_string: 'c' },
        ],
      },
      current: 'a',
    },
    expect: 'c',
  },
  {
    description: 'a MultiEdit with one edit that cannot apply cannot apply',
    given: {
      tool: 'MultiEdit',
      toolInput: {
        edits: [
          { old_string: 'a', new_string: 'b' },
          { old_string: 'zz', new_string: 'c' },
        ],
      },
      current: 'a',
    },
    expect: null,
  },
  {
    description: 'another tool cannot apply',
    given: { tool: 'Read', toolInput: {}, current: 'a' },
    expect: null,
  },
];

describe('asBootBudgetWriteProposed', () => {
  TEST_CASES.forEach((thisCase) =>
    given(thisCase.description, () => {
      then(`it yields ${JSON.stringify(thisCase.expect)}`, () => {
        expect(asBootBudgetWriteProposed(thisCase.given)).toEqual(
          thisCase.expect,
        );
      });
    }),
  );
});
