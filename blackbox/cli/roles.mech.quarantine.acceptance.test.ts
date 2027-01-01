import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestRepoOfMechs } from '@/blackbox/.test/infra/genTestRepoOfMechs';

jest.setTimeout(180_000);

const SKILLS = {
  'say.hello': 'echo hello',
  'nap.long': 'echo afloat\nsleep 60',
};
const MECH = [
  'skills:',
  '  say.hello: { budget: { time: { wall: PT30S } } }',
  '  nap.long: { budget: { time: { wall: PT0.5S } } }',
];
const NAP = 'skill://repo=.this/role=any/skill=nap.long';

/**
 * .what = a skill is quarantined, refused, and lifted, as a person or a clone goes through it
 */
describe('roles.mech.quarantine.acceptance', () => {
  given('[case1] a skill that is past its budget each time', () => {
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'mech-quarantine',
        skills: SKILLS,
        mech: MECH,
      }),
    );
    afterAll(() => repo.teardown());

    when('[t0] it is called three times', () => {
      const said = useBeforeAll(async () => ({
        first: await repo.rhx(['nap.long']),
        second: await repo.rhx(['nap.long']),
        third: await repo.rhx(['nap.long']),
      }));

      then('each is ended, and the third says it is quarantined', () => {
        expect(said.first.stderr).toContain('strike = 1 of 3');
        expect(said.second.stderr).toContain('strike = 2 of 3');
        expect(said.third.stderr).toContain('strike = 3 of 3');
        expect(said.third.stderr).toContain('and is now quarantined');
        expect(said.third.exit).toEqual(201);
        expect(repo.asPlain(said.third.stderr)).toMatchSnapshot();
      });
      then('the first two say how near it is, and refuse no call yet', () => {
        expect(said.first.exit).toEqual(201);
        expect(said.second.exit).toEqual(201);
        expect(repo.asPlain(said.first.stderr)).toMatchSnapshot();
        expect(repo.asPlain(said.second.stderr)).toMatchSnapshot();
      });
    });

    when('[t1] it is called once more', () => {
      const said = useBeforeAll(async () => repo.rhx(['nap.long']));

      then('it is refused, exit 2, and never starts', () => {
        expect(said.exit).toEqual(2);
        expect(said.stdout).not.toContain('afloat');
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
      });
      then('its peer still runs', async () => {
        const peer = await repo.rhx(['say.hello']);
        expect(peer.exit).toEqual(0);
        expect(peer.stdout).toContain('hello\n');
      });
    });

    when('[t2] it is asked what is quarantined', () => {
      then('the skill, why, and the command that lifts it', async () => {
        const said = await repo.rhx(['roles', 'mech', 'quarantine', 'get']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('1 quarantined');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
      });
      then('`rhx get` says the same of that skill', async () => {
        const said = await repo.rhx(['get', NAP]);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('quarantined');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
      });
    });

    when('[t3] its author mends it, and lifts it with that command', () => {
      const said = useBeforeAll(async () => {
        repo.putSkill('nap.long', 'echo ashore');
        const { stdout } = await repo.rhx([
          'roles',
          'mech',
          'quarantine',
          'get',
        ]);
        const [, command = ''] =
          /rhx (roles mech quarantine del .*--mode apply)/.exec(stdout) ?? [];
        const [, planned = ''] = /^(.*) --mode apply$/.exec(command) ?? [];
        return {
          plan: await repo.rhx(planned.split(' ')),
          refused: await repo.rhx(['nap.long']),
          lift: await repo.rhx(command.split(' ')),
          after: await repo.rhx(['nap.long']),
        };
      });

      then('with no --mode it is a plan, and the skill stays refused', () => {
        expect(said.plan.exit).toEqual(0);
        expect(repo.asPlain(said.plan.stdout)).toMatchSnapshot();
        expect(said.refused.exit).toEqual(2);
      });
      then('with it the skill is lifted, and runs', () => {
        expect(said.lift.exit).toEqual(0);
        expect(repo.asPlain(said.lift.stdout)).toMatchSnapshot();
        expect(said.after.exit).toEqual(0);
        expect(said.after.stdout).toContain('ashore\n');
      });
      then('the order and its lift are on record', () => {
        const orders = repo
          .getAllRecords()
          .filter((one) => one.kind === 'quarantine');
        expect(orders).toHaveLength(2);
      });
    });

    when('[t4] it is broken again, three times', () => {
      then('get says that it was lifted before', async () => {
        repo.putSkill('nap.long', SKILLS['nap.long']);
        for (const _ of [1, 2, 3]) await repo.rhx(['nap.long']);
        const said = await repo.rhx(['roles', 'mech', 'quarantine', 'get']);
        expect(said.stdout).toContain('1 quarantined');
        expect(said.stdout).toContain('lifted');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
      });
    });

    when('[t5] all of them are lifted', () => {
      then('there are none', async () => {
        const lift = await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'del'],
          ...['--skill', 'nap.long', '--mode', 'apply'],
        ]);
        expect(lift.exit).toEqual(0);
        const said = await repo.rhx(['roles', 'mech', 'quarantine', 'get']);
        expect(said.stdout).toContain('0 quarantined');
      });
    });
  });

  given('[case2] a person with two worktrees', () => {
    const repo = useBeforeAll(async () => {
      const one = genTestRepoOfMechs({
        slug: 'mech-quarantine-one',
        skills: SKILLS,
        mech: MECH,
      });
      const peer = genTestRepoOfMechs({
        slug: 'mech-quarantine-peer',
        skills: SKILLS,
        mech: MECH,
        home: one.home,
      });
      return { one, peer };
    });
    afterAll(() => {
      repo.one.teardown();
      repo.peer.teardown();
    });
    const set = [
      ...['roles', 'mech', 'quarantine', 'set', '--skill', 'say.hello'],
      ...['--reason', 'it floods the log', '--mode', 'apply'],
    ];

    when('[t0] they quarantine a skill in one, twice', () => {
      then('it is refused there alone, and it is one quarantine', async () => {
        const said = await repo.one.rhx(set);
        expect(said.exit).toEqual(0);
        await repo.one.rhx(set);
        const refused = await repo.one.rhx(['say.hello']);
        expect(refused.exit).toEqual(2);
        expect(refused.stderr).toContain('it floods the log');
        expect((await repo.peer.rhx(['say.hello'])).exit).toEqual(0);
        const got = await repo.one.rhx(['roles', 'mech', 'quarantine', 'get']);
        expect(got.stdout).toContain('1 quarantined');
      });
    });

    when('[t1] they set it for the whole grove', () => {
      then('the other worktree refuses it too, and says whose', async () => {
        await repo.one.rhx([...set, '--scope', 'grove']);
        const refused = await repo.peer.rhx(['say.hello']);
        expect(refused.exit).toEqual(2);
        expect(refused.stderr).toContain('scope = grove');
        expect(repo.peer.asPlain(refused.stderr)).toMatchSnapshot();
      });
    });

    when('[t2] the narrow one is lifted', () => {
      then('the wide one still refuses, and the lift says so', async () => {
        const lift = await repo.one.rhx([
          ...['roles', 'mech', 'quarantine', 'del', '--skill', 'say.hello'],
          ...['--mode', 'apply'],
        ]);
        expect(lift.exit).toEqual(0);
        expect(lift.stdout).toContain('still refused, by a wider one');
        expect((await repo.one.rhx(['say.hello'])).exit).toEqual(2);
      });
    });

    when('[t3] the wide one is lifted', () => {
      then('it runs in both', async () => {
        const lift = await repo.peer.rhx([
          ...['roles', 'mech', 'quarantine', 'del', '--skill', 'say.hello'],
          ...['--scope', 'grove', '--mode', 'apply'],
        ]);
        expect(lift.exit).toEqual(0);
        expect((await repo.one.rhx(['say.hello'])).exit).toEqual(0);
        expect((await repo.peer.rhx(['say.hello'])).exit).toEqual(0);
      });
    });
  });
});
