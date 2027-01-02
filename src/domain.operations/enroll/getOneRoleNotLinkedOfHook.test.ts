import { getOneRoleNotLinkedOfHook } from './getOneRoleNotLinkedOfHook';

const ROLES_LINKED = ['bhrain/driver', 'ehmpathy/mechanic'];

const TEST_CASES = [
  {
    description: 'a hook of a role no link names is named, pinned',
    given: {
      author: 'repo=bhrain/role=achiever',
      command: 'echo x',
      rolesLinked: ROLES_LINKED,
    },
    expect: { output: 'bhrain/achiever' },
  },
  {
    description: 'a hook of a linked role stays',
    given: {
      author: 'repo=bhrain/role=driver',
      command: 'echo x',
      rolesLinked: ROLES_LINKED,
    },
    expect: { output: null },
  },
  {
    description:
      'a hook of a role of one repo is not vouched for by the same slug of another',
    given: {
      author: 'repo=other/role=driver',
      command: 'echo x',
      rolesLinked: ROLES_LINKED,
    },
    expect: { output: 'other/driver' },
  },
  {
    description: 'a hook with no author stays',
    given: {
      author: null,
      command: 'echo by-hand',
      rolesLinked: ROLES_LINKED,
    },
    expect: { output: null },
  },
  {
    description: 'an author with no role stays (the dispatcher)',
    given: {
      author: 'rhachet/hooks.dispatch',
      command: 'bash hooks.dispatch.sh',
      rolesLinked: ROLES_LINKED,
    },
    expect: { output: null },
  },
  {
    description: 'the repo stop sweep stays, though no `.this` role is linked',
    given: {
      author: 'repo=.this/role=any',
      command: 'npx rhx roles cost --all --when hook.onStop',
      rolesLinked: ROLES_LINKED,
    },
    expect: { output: null },
  },
  {
    description:
      'a hook of an unlinked `.this` role that is not the sweep is named',
    given: {
      author: 'repo=.this/role=any',
      command: 'echo x',
      rolesLinked: ROLES_LINKED,
    },
    expect: { output: '.this/any' },
  },
  {
    description:
      'an author with a role and no repo names no pinned role, so it stays',
    given: {
      author: 'role=achiever',
      command: 'echo x',
      rolesLinked: ROLES_LINKED,
    },
    expect: { output: null },
  },
  {
    description:
      'a hook of another role that carries the sweep command is named: only a `.this` author is the sweep',
    given: {
      author: 'repo=bhrain/role=achiever',
      command: 'npx rhx roles cost --all --when hook.onStop',
      rolesLinked: ROLES_LINKED,
    },
    expect: { output: 'bhrain/achiever' },
  },
];

describe('getOneRoleNotLinkedOfHook', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(getOneRoleNotLinkedOfHook(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
