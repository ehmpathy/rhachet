import { BrainHook } from '@src/domain.objects/BrainHook';
import type { RoleHooksRead } from '@src/domain.objects/RoleHooksRead';

import { getOneRoleHookChanges } from './getOneRoleHookChanges';

/**
 * .what = a guard of one role, by its command, its timeout, and the place it was declared in
 */
const asHook = (input: {
  command: string;
  seconds: number;
  form: 'triggs' | 'onBrain';
}): BrainHook =>
  new BrainHook({
    author: 'repo=surfschool/role=surfer',
    event: 'onTool',
    command: input.command,
    timeout: { seconds: input.seconds },
    form: input.form,
  });

const TIDE_OF_TRIGGS = asHook({ command: 'tide', seconds: 5, form: 'triggs' });
const TIDE_OF_CODE = asHook({ command: 'tide', seconds: 9, form: 'onBrain' });
const WAX = asHook({ command: 'wax', seconds: 5, form: 'onBrain' });
const WAX_LONGER = asHook({ command: 'wax', seconds: 9, form: 'onBrain' });
const NONE = { add: [], update: [], remove: [], same: [], kept: [] };

const TEST_CASES: {
  description: string;
  read: RoleHooksRead;
  declared: BrainHook[];
  installed: BrainHook[];
  expect: ReturnType<typeof getOneRoleHookChanges>;
}[] = [
  {
    description: 'whole: a new one is added, and one declared no more goes',
    read: 'whole',
    declared: [WAX],
    installed: [TIDE_OF_TRIGGS],
    expect: { ...NONE, add: [WAX], remove: [TIDE_OF_TRIGGS] },
  },
  {
    description: 'whole: a move back to `hooks.onBrain` is a change',
    read: 'whole',
    declared: [TIDE_OF_CODE],
    installed: [TIDE_OF_TRIGGS],
    expect: { ...NONE, update: [TIDE_OF_CODE] },
  },
  {
    description: 'whole: one installed as declared is the same',
    read: 'whole',
    declared: [WAX],
    installed: [WAX],
    expect: { ...NONE, same: [WAX] },
  },
  {
    description: 'whole, and none is declared: the last one goes',
    read: 'whole',
    declared: [],
    installed: [WAX],
    expect: { ...NONE, remove: [WAX] },
  },
  {
    description: 'part: none goes, though none is declared',
    read: 'part',
    declared: [],
    installed: [TIDE_OF_TRIGGS, WAX],
    expect: { ...NONE, kept: [TIDE_OF_TRIGGS, WAX] },
  },
  {
    description: 'part: the older declaration in code is not laid over a guard',
    read: 'part',
    declared: [TIDE_OF_CODE],
    installed: [TIDE_OF_TRIGGS],
    expect: { ...NONE, kept: [TIDE_OF_TRIGGS] },
  },
  {
    description: 'part: one of code is changed by code, and a new one is added',
    read: 'part',
    declared: [WAX_LONGER, TIDE_OF_CODE],
    installed: [WAX],
    expect: { ...NONE, add: [TIDE_OF_CODE], update: [WAX_LONGER] },
  },
  {
    description: 'none: naught changes',
    read: 'none',
    declared: [WAX_LONGER],
    installed: [WAX, TIDE_OF_TRIGGS],
    expect: { ...NONE, kept: [WAX, TIDE_OF_TRIGGS] },
  },
];

describe('getOneRoleHookChanges', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(getOneRoleHookChanges(thisCase)).toEqual(thisCase.expect);
    }),
  );
});
