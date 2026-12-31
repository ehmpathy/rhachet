import { asMechSockWent } from './asMechSockWent';

type Ran = Parameters<typeof asMechSockWent>[0];
const asEnded = (exit: number): Ran => ({
  exit,
  outcome: { how: 'ended', exit, loss: null, watch: 'watched' },
});
const CASES: {
  description: string;
  given: Ran;
  expect: ReturnType<typeof asMechSockWent>;
}[] = [
  {
    description: 'exit 0 is well',
    given: asEnded(0),
    expect: { went: 'well' },
  },
  {
    description: 'an exit of its own spends a try, 201 too',
    given: asEnded(201),
    expect: { went: 'bad', cause: 'exit 201', begun: 'yes', later: 'maybe' },
  },
  {
    description: 'exit 2 says that no try will do',
    given: asEnded(2),
    expect: { went: 'bad', cause: 'exit 2', begun: 'yes', later: 'never' },
  },
  {
    description: 'one that found no place spends none',
    given: {
      exit: 2,
      outcome: { how: 'refused', cause: 'skill-full', watch: 'watched' },
    },
    expect: {
      went: 'undone',
      cause: 'skill-full',
      begun: 'no',
      later: 'maybe',
    },
  },
  {
    description: 'one that was cut short spends none',
    given: {
      exit: 130,
      outcome: { how: 'cancelled', cause: 'interrupted', watch: 'watched' },
    },
    expect: {
      went: 'undone',
      cause: 'interrupted',
      begun: 'yes',
      later: 'maybe',
    },
  },
  {
    description: 'a sum that its peers used up spends none',
    given: {
      exit: 201,
      outcome: {
        how: 'cancelled',
        cause: 'role-spent',
        spentBy: 'peers',
        watch: 'watched',
      },
    },
    expect: {
      went: 'undone',
      cause: 'role-spent',
      begun: 'yes',
      later: 'maybe',
    },
  },
  {
    description: 'a sum that it used up itself spends one',
    given: {
      exit: 201,
      outcome: {
        how: 'cancelled',
        cause: 'role-spent',
        spentBy: 'self',
        watch: 'watched',
      },
    },
    expect: { went: 'bad', cause: 'role-spent', begun: 'yes', later: 'maybe' },
  },
  {
    description: 'a gate that was lost spends one',
    given: { exit: 1, outcome: { how: 'lost', watch: 'watched' } },
    expect: { went: 'bad', cause: 'lost', begun: 'yes', later: 'maybe' },
  },
  {
    description: 'with no gate, its exit is all there is',
    given: { exit: 1, outcome: null },
    expect: { went: 'bad', cause: 'exit 1', begun: 'yes', later: 'maybe' },
  },
];

describe('asMechSockWent', () => {
  for (const thisCase of CASES)
    test(thisCase.description, () => {
      expect(asMechSockWent(thisCase.given)).toEqual(thisCase.expect);
    });
});
