import { given, then, when } from 'test-fns';

import { ActorOndisk } from '@src/domain.objects/ActorOndisk';

import { asActorListView } from './asActorListView';

describe('asActorListView', () => {
  given('[case1] no enrolled actors on a LINKED repo', () => {
    when('[t0] the view is built with linked=true', () => {
      const view = asActorListView({ actors: [], linked: true, lenses: [] });

      then('the tree names the enroll get-started move', () => {
        expect(view.tree).toContain('no actors enrolled yet');
        expect(view.tree).toContain('rhx enroll');
      });

      then('the data carries an empty actors list', () => {
        expect(view.data.actors).toEqual([]);
      });
    });
  });

  given('[case1b] no enrolled actors on a NEVER-linked repo', () => {
    when('[t0] the view is built with linked=false', () => {
      const view = asActorListView({ actors: [], linked: false, lenses: [] });

      then('the tree names the DISTINCT link fix, not the enroll one', () => {
        expect(view.tree).toContain('repo not linked');
        expect(view.tree).toContain('rhx init --roles');
      });

      then('the tree omits the inaccurate enroll empty-state', () => {
        expect(view.tree).not.toContain('no actors enrolled yet');
      });

      then('the data still carries an empty actors list', () => {
        expect(view.data.actors).toEqual([]);
      });
    });
  });

  given('[case2] two enrolled actors', () => {
    const actors = [
      new ActorOndisk({
        repoPath: '/repo',
        exid: 'hash=aaaa1111',
        brain: 'claude',
        roles: ['mechanic'],
      }),
      new ActorOndisk({
        repoPath: '/repo',
        exid: 'hash=bbbb2222',
        brain: 'codex',
        roles: ['architect', 'driver'],
      }),
    ];

    when('[t0] the view is built', () => {
      const view = asActorListView({ actors, linked: true, lenses: [] });

      then('the tree names each actor with brain + roles', () => {
        expect(view.tree).toContain('brain=claude');
        expect(view.tree).toContain('roles=architect,driver');
      });

      then('the tree renders the WHOLE exid, so `@<exid>` pastes', () => {
        // `genEnrollmentHash` mints 8 chars, so the fixture IS a real-width hash and
        // this view's one contract is that a human can copy the address off the list
        // and re-type it (define.address-sigils). the `  brain=` suffix is what gives
        // the clamp teeth — a 7-char render would miss it
        expect(view.tree).toContain('@hash=aaaa1111  brain=claude');
      });

      then('the data carries the same exid a machine reaches by', () => {
        expect(view.data.actors[0]!.exid).toEqual('hash=aaaa1111');
      });

      then('the rendered tree matches the snapshot (visual regression)', () => {
        // pins the WHOLE two-actor layout — the `├─`/`└─` branch prefixes, the
        // `@<hash>` address, the sorted roles, the brain — so a glyph or alignment
        // drift a per-field assert would miss surfaces in review
        // (rule.require.snapshots). the inputs are hardcoded, so this is stable
        expect(view.tree).toMatchSnapshot();
      });
    });
  });

  given('[case3] a repo actor beside a .this lens it does not boot', () => {
    const actors = [
      new ActorOndisk({
        repoPath: '/repo',
        exid: 'repo=ambient',
        brain: 'claude',
        roles: ['any', 'mechanic'],
      }),
      new ActorOndisk({
        repoPath: '/repo',
        exid: 'hash=aaaa1111',
        brain: 'claude',
        roles: ['mechanic'],
      }),
    ];

    when('[t0] the view is built with two lenses', () => {
      const view = asActorListView({
        actors,
        linked: true,
        lenses: ['persona.carol', 'persona.dave'],
      });

      then('each lens is named under the repo actor, with its enroll', () => {
        expect(view.tree).toEqual(
          [
            '🎭 actors',
            '   ├─ @repo=ambient  brain=claude  roles=any,mechanic',
            '   │  └─ lenses, not ambient — enroll by name',
            '   │     ├─ persona.carol',
            '   │     │  └─ rhx enroll claude --roles +persona.carol',
            '   │     └─ persona.dave',
            '   │        └─ rhx enroll claude --roles +persona.dave',
            '   └─ @hash=aaaa1111  brain=claude  roles=mechanic',
          ].join('\n'),
        );
      });

      then('the data carries the lenses a machine reads', () => {
        expect(view.data.lenses).toEqual(['persona.carol', 'persona.dave']);
      });

      then('the rendered tree matches the snapshot', () => {
        expect(view.tree).toMatchSnapshot();
      });
    });

    when('[t1] the view is built with no lenses', () => {
      const view = asActorListView({ actors, linked: true, lenses: [] });

      then('the repo actor line has no subtree', () => {
        expect(view.tree).not.toContain('lenses');
      });
    });
  });
});
