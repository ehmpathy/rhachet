import { getError, given, then, when } from 'test-fns';

import { RoleHookOnIntake } from '@src/domain.objects/RoleHookOnIntake';

import { getAllBrainHooksOfRoleHooksOnIntake } from './getAllBrainHooksOfRoleHooksOnIntake';

const author = 'repo=demo/role=fixture';
const genConsumer = (input: Partial<RoleHookOnIntake>) =>
  new RoleHookOnIntake({
    slug: 'asks',
    command: './node_modules/.bin/rhx fixture.asks.sweep --when hook.onStop',
    timeout: 'PT5S',
    ...input,
  });

describe('getAllBrainHooksOfRoleHooksOnIntake', () => {
  given('a role that declares two distinct consumers', () => {
    const consumers = [
      genConsumer({ slug: 'asks' }),
      genConsumer({
        slug: 'seeds',
        command: 'rhx fixture.seeds.sweep --when hook.onStop',
      }),
    ];

    when('they are read as brain hooks', () => {
      const hooks = getAllBrainHooksOfRoleHooksOnIntake({ consumers, author });

      then('each lands on Stop with the matcher `intake:<slug>`', () => {
        expect(
          hooks.flatMap((hook) => [[hook.event, hook.filter?.what]]),
        ).toEqual([
          ['onStop', 'intake:asks'],
          ['onStop', 'intake:seeds'],
        ]);
      });

      then('each carries its role as author, and its own timeout', () => {
        hooks.forEach((hook) => {
          expect(hook.author).toEqual(author);
          expect(hook.timeout).toEqual('PT5S');
        });
      });
    });
  });

  given('a role that declares no consumer', () => {
    then('it yields no hook', () => {
      expect(
        getAllBrainHooksOfRoleHooksOnIntake({ consumers: [], author }),
      ).toEqual([]);
    });
  });

  given('a role that declares two consumers under one slug', () => {
    const consumers = [
      genConsumer({ slug: 'asks' }),
      genConsumer({
        slug: 'asks',
        command: 'rhx fixture.asks.tally --when hook.onStop',
      }),
    ];

    then('it is refused', async () => {
      const error = await getError(async () =>
        getAllBrainHooksOfRoleHooksOnIntake({ consumers, author }),
      );
      expect(error.message).toContain("two consumers share the slug 'asks'");
      expect(error.message).toMatchSnapshot();
    });
  });

  given('a role that declares two consumers under one command', () => {
    const consumers = [
      genConsumer({ slug: 'asks' }),
      genConsumer({ slug: 'seeds' }),
    ];

    then('it is refused, since one would shadow the other', async () => {
      const error = await getError(async () =>
        getAllBrainHooksOfRoleHooksOnIntake({ consumers, author }),
      );
      expect(error.message).toContain('share one command');
      expect(error.message).toMatchSnapshot();
    });
  });

  given('a consumer slug that is no plain slug', () => {
    ['Asks', 'a b', 'a/b', 'a.b', '-a', ''].forEach((slug) => {
      when(`the slug is '${slug}'`, () => {
        then('it is refused', async () => {
          const error = await getError(async () =>
            getAllBrainHooksOfRoleHooksOnIntake({
              consumers: [genConsumer({ slug })],
              author,
            }),
          );
          expect(error.message).toContain('lowercase words joined by dashes');
          expect(error.message).toMatchSnapshot();
        });
      });
    });
  });
});
