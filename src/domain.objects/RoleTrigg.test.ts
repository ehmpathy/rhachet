import { RoleTrigg } from './RoleTrigg';

const ENTRY = {
  repo: '.this',
  role: 'any',
  invoke: 'rhx eco.digest',
  budget: null,
};

/**
 * .what = what each kind may not have, refused at compile time by `npm run test:types`
 */
() => {
  const _cron: RoleTrigg<'cron'> = {
    ...ENTRY,
    kind: 'cron',
    source: 'rhx get cron://PT1H --output echo',
    // @ts-expect-error - a tick has no kinds to pick from
    filter: { what: 'review' },
  };
  const _hook: RoleTrigg<'hook'> = {
    ...ENTRY,
    kind: 'hook',
    // @ts-expect-error - the brain has no such event
    source: 'hook://brain.onTools',
    filter: null,
  };
  const _sock: RoleTrigg<'sock'> = {
    ...ENTRY,
    kind: 'sock',
    source: 'rhx get sock://github.events --output echo',
    // @ts-expect-error - only a tool's call has a side
    filter: { what: 'review', when: 'after' },
  };
  void [_cron, _hook, _sock];
};

describe('RoleTrigg', () => {
  test('an entry is told apart by its role, its source, and its call', () => {
    expect(RoleTrigg.unique).toEqual(['repo', 'role', 'source', 'invoke']);
  });

  test('every kind is one shape, key for key', () => {
    const hook = new RoleTrigg<'hook'>({
      ...ENTRY,
      kind: 'hook',
      source: 'hook://brain.onTool',
      filter: { what: 'Write|Edit', when: 'after' },
    });
    const cron = new RoleTrigg<'cron'>({
      ...ENTRY,
      kind: 'cron',
      source: 'rhx get cron://PT1H --output echo',
      filter: null,
    });
    const sock = new RoleTrigg<'sock'>({
      ...ENTRY,
      kind: 'sock',
      source: 'rhx get sock://github.events --output echo',
      filter: { what: 'review' },
    });
    expect(Object.keys(cron).sort()).toEqual(Object.keys(hook).sort());
    expect(Object.keys(sock).sort()).toEqual(Object.keys(hook).sort());
  });
});
