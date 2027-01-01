import { given, then, when } from 'test-fns';

import { Role } from '@src/domain.objects/Role';
import type { RoleHooksOnBrain } from '@src/domain.objects/RoleHooksOnBrain';
import { RoleTrigg } from '@src/domain.objects/RoleTrigg';
import { getOneMechBudgetForInvocation } from '@src/domain.operations/mech/budget/getOneMechBudgetForInvocation';
import { asMechBudgetOfManifestBudget } from '@src/domain.operations/mech/manifest/asMechBudgetOfManifestBudget';
import { asMechManifestBudgetOfValues } from '@src/domain.operations/mech/manifest/asMechManifestBudgetOfValues';

import { asRoleWithTriggHooks } from './asRoleWithTriggHooks';

const REF = { repo: 'surfschool', role: 'surfer' };

const genSurfer = (onBrain?: RoleHooksOnBrain): Role =>
  new Role({
    slug: 'surfer',
    name: 'Surfer',
    purpose: 'surf',
    readme: { uri: 'readme.md' },
    traits: [],
    skills: { dirs: [], refs: [] },
    briefs: { dirs: [] },
    ...(onBrain && { hooks: { onBrain } }),
  });

const genTrigg = (input: {
  source?: RoleTrigg<'hook'>['source'];
  invoke: string;
}): RoleTrigg =>
  new RoleTrigg<'hook'>({
    repo: REF.repo,
    role: REF.role,
    kind: 'hook',
    source: input.source ?? 'hook://brain.onTool',
    filter: { what: 'Bash', when: 'before' },
    invoke: input.invoke,
    budget: null,
  });

/** the limits of an invocation whose wall is that of a budget of the repo's own */
const genChosenOfWall = (input: { invoke: string; wall: 'PT7S' }) => ({
  mech: '*',
  trigg: 'hook://brain.onTool',
  invoke: input.invoke,
  role: 'repo=surfschool/role=surfer',
  limits: getOneMechBudgetForInvocation({
    trigg: null,
    skill: null,
    role: null,
    repo: null,
    limit: asMechBudgetOfManifestBudget({
      budget: asMechManifestBudgetOfValues({
        values: { 'time.wall': input.wall },
        reason: null,
      }),
    }),
  }),
});

describe('asRoleWithTriggHooks', () => {
  given(
    '[case1] a role with a hook under onBrain, and no trigg, and no ban',
    () => {
      const role = genSurfer({
        onTool: [{ command: 'rhx reef.guard', timeout: 'PT5S' }],
      });

      when('[t0] the hooks are merged', () => {
        then('the role is as it was', () => {
          expect(
            asRoleWithTriggHooks({
              role,
              ref: REF,
              triggs: [],
              chosen: [],
              bans: [],
            }),
          ).toBe(role);
        });
      });
    },
  );

  given('[case2] a trigg of a hook, that no budget speaks of', () => {
    when('[t0] the hooks are merged', () => {
      const merged = asRoleWithTriggHooks({
        role: genSurfer(),
        ref: REF,
        triggs: [genTrigg({ invoke: 'rhx tide.guard' })],
        chosen: [],
        bans: [],
      });

      then(
        'it is a hook of the form triggs, with the fallback wall and its filter',
        () => {
          expect(merged.hooks?.onBrain?.onTool).toMatchObject([
            {
              command: 'rhx tide.guard',
              timeout: 'PT60S',
              filter: { what: 'Bash', when: 'before' },
              form: 'triggs',
            },
          ]);
        },
      );
    });
  });

  given('[case3] a trigg with a wall of its own in the budget', () => {
    when('[t0] the hooks are merged', () => {
      const merged = asRoleWithTriggHooks({
        role: genSurfer(),
        ref: REF,
        triggs: [genTrigg({ invoke: 'rhx tide.guard' })],
        chosen: [genChosenOfWall({ invoke: 'rhx tide.guard', wall: 'PT7S' })],
        bans: [],
      });

      then('the timeout of the hook is that wall', () => {
        expect(merged.hooks?.onBrain?.onTool?.[0]?.timeout).toEqual('PT7S');
      });
    });
  });

  given(
    '[case4] one command declared in both places, and another in one',
    () => {
      when('[t0] the hooks are merged', () => {
        const merged = asRoleWithTriggHooks({
          role: genSurfer({
            onTool: [
              { command: 'rhx tide.guard', timeout: 'PT5S' },
              { command: 'rhx reef.guard', timeout: 'PT5S' },
            ],
          }),
          ref: REF,
          triggs: [genTrigg({ invoke: 'rhx tide.guard' })],
          chosen: [],
          bans: [],
        });

        then(
          'the one in both is one, of triggs; the one of onBrain stays ahead of it',
          () => {
            expect(
              merged.hooks?.onBrain?.onTool?.flatMap((hook) => [
                [hook.command, hook.form],
              ]),
            ).toEqual([
              ['rhx reef.guard', undefined],
              ['rhx tide.guard', 'triggs'],
            ]);
          },
        );
      });
    },
  );

  given(
    '[case5] a ban on tool calls, and a hook on tool calls and one on stops',
    () => {
      when('[t0] the hooks are merged', () => {
        const merged = asRoleWithTriggHooks({
          role: genSurfer({
            onTool: [{ command: 'rhx reef.guard', timeout: 'PT5S' }],
            onStop: [{ command: 'rhx tide.log', timeout: 'PT5S' }],
          }),
          ref: REF,
          triggs: [genTrigg({ invoke: 'rhx tide.guard' })],
          chosen: [],
          bans: [{ source: 'hook://brain.onTool' }],
        });

        then(
          'no hook is on tool calls, from either place, and the stop hook stays',
          () => {
            expect(merged.hooks?.onBrain?.onTool).toEqual([]);
            expect(merged.hooks?.onBrain?.onStop).toMatchObject([
              { command: 'rhx tide.log' },
            ]);
          },
        );
      });
    },
  );
});
