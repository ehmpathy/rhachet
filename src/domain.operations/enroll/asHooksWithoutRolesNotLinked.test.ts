import type { ClaudeCodeSettings } from '@src/domain.operations/brains/claudeCodeSettings';

import { asHooksWithoutRolesNotLinked } from './asHooksWithoutRolesNotLinked';

const hookOf = (input: { author: string | null; command: string }) => ({
  type: 'command' as const,
  command: input.command,
  ...(input.author ? { author: input.author } : {}),
});

describe('asHooksWithoutRolesNotLinked', () => {
  const rolesLinked = ['bhrain/driver'];

  describe('given: [case1] hooks of a linked role, an unlinked role and no author', () => {
    const settings: ClaudeCodeSettings = {
      hooks: {
        SessionStart: [
          {
            matcher: '*',
            hooks: [
              hookOf({ author: 'repo=bhrain/role=driver', command: 'a' }),
              hookOf({ author: 'repo=bhrain/role=achiever', command: 'b' }),
              hookOf({ author: null, command: 'c' }),
            ],
          },
        ],
        Stop: [
          {
            matcher: '*',
            hooks: [
              hookOf({ author: 'repo=bhrain/role=telepath', command: 'd' }),
            ],
          },
        ],
      },
    };
    describe('when: [t0] the hooks of roles not linked are cut', () => {
      const result = asHooksWithoutRolesNotLinked({ settings, rolesLinked });
      it('then: it names the roles, sorted and once, and counts each hook cut', () => {
        expect(result.roles).toEqual(['bhrain/achiever', 'bhrain/telepath']);
        expect(result.count).toEqual(2);
      });
      it('then: the linked hook and the hook with no author stay, in order', () => {
        const commands = (result.settings.hooks?.SessionStart ?? []).flatMap(
          (entry) => entry.hooks.flatMap((hook) => [hook.command]),
        );
        expect(commands).toEqual(['a', 'c']);
      });
      it('then: an event with no hook left is gone', () => {
        expect(result.settings.hooks?.Stop).toBeUndefined();
      });
      it('then: the input is not changed', () => {
        expect(settings.hooks?.Stop).toHaveLength(1);
        expect(settings.hooks?.SessionStart?.[0]?.hooks).toHaveLength(3);
      });
    });
  });

  describe('given: [case2] no hook names a role that is not linked', () => {
    const settings: ClaudeCodeSettings = {
      hooks: {
        SessionStart: [
          {
            matcher: '*',
            hooks: [
              hookOf({ author: 'repo=bhrain/role=driver', command: 'a' }),
              hookOf({ author: null, command: 'c' }),
            ],
          },
        ],
      },
    };
    describe('when: [t0] the hooks of roles not linked are cut', () => {
      const result = asHooksWithoutRolesNotLinked({ settings, rolesLinked });
      it('then: the same settings come back, with no cut', () => {
        expect(result.settings).toBe(settings);
        expect(result.roles).toEqual([]);
        expect(result.count).toEqual(0);
      });
    });
  });

  describe('given: [case4] a hand-edited entry that has no hooks array', () => {
    // a parse of a file, as a tracked settings file is read; the type requires `hooks`, a file may not carry it
    const settings = JSON.parse(
      JSON.stringify({
        hooks: {
          SessionStart: [
            { matcher: '*' },
            {
              matcher: '*',
              hooks: [
                hookOf({ author: 'repo=bhrain/role=achiever', command: 'b' }),
              ],
            },
          ],
        },
      }),
    ) as ClaudeCodeSettings;
    describe('when: [t0] the hooks of roles not linked are cut', () => {
      const result = asHooksWithoutRolesNotLinked({ settings, rolesLinked });
      it('then: it cuts the leak and does not throw on the entry with no hooks', () => {
        expect(result.roles).toEqual(['bhrain/achiever']);
        expect(result.count).toEqual(1);
        expect(result.settings.hooks?.SessionStart).toBeUndefined();
      });
    });
  });

  describe('given: [case5] a checkout with no link at all, before `rhx init`', () => {
    const settings: ClaudeCodeSettings = {
      hooks: {
        SessionStart: [
          {
            matcher: '*',
            hooks: [
              hookOf({ author: 'repo=bhrain/role=driver', command: 'a' }),
              hookOf({ author: null, command: 'c' }),
              hookOf({ author: 'repo=bhrain/role=achiever', command: 'b' }),
            ],
          },
        ],
      },
    };
    describe('when: [t0] the hooks of roles not linked are cut', () => {
      const result = asHooksWithoutRolesNotLinked({
        settings,
        rolesLinked: [],
      });
      it('then: each hook with an author is cut, and the hook with no author stays', () => {
        expect(result.count).toEqual(2);
        expect(result.roles).toEqual(['bhrain/achiever', 'bhrain/driver']);
        const commands = (result.settings.hooks?.SessionStart ?? []).flatMap(
          (entry) => entry.hooks.flatMap((hook) => [hook.command]),
        );
        expect(commands).toEqual(['c']);
      });
    });
  });

  describe('given: [case3] settings with no hooks', () => {
    const settings: ClaudeCodeSettings = {};
    describe('when: [t0] the hooks of roles not linked are cut', () => {
      const result = asHooksWithoutRolesNotLinked({ settings, rolesLinked });
      it('then: the same settings come back, with no cut', () => {
        expect(result.settings).toBe(settings);
        expect(result.count).toEqual(0);
      });
    });
  });
});
