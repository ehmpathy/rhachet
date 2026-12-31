import { getError, given, then, when } from 'test-fns';

import { asCloneExchangeIntakeConsumerOfRule } from './asCloneExchangeIntakeConsumerOfRule';

const genRule = (
  input: Partial<
    Parameters<typeof asCloneExchangeIntakeConsumerOfRule>[0]['rule']
  >,
) => ({
  event: 'Stop',
  matcher: 'intake:inbox',
  author: 'repo=test/role=tester',
  command: 'cat > /dev/null',
  timeoutSeconds: 5,
  ...input,
});

describe('asCloneExchangeIntakeConsumerOfRule', () => {
  given('a Stop rule whose matcher is `intake:<slug>`', () => {
    when('it is read', () => {
      then('it is a consumer, keyed by the slug', () => {
        expect(
          asCloneExchangeIntakeConsumerOfRule({ rule: genRule({}) }),
        ).toEqual({
          slug: 'inbox',
          author: 'repo=test/role=tester',
          command: 'cat > /dev/null',
          timeout: { seconds: 5 },
        });
      });
    });
  });

  given('a rule that is no consumer', () => {
    then('a rule of another event is no consumer', () => {
      expect(
        asCloneExchangeIntakeConsumerOfRule({
          rule: genRule({ event: 'PreToolUse' }),
        }),
      ).toBeNull();
    });

    then('a Stop rule with no `intake:` matcher is no consumer', () => {
      expect(
        asCloneExchangeIntakeConsumerOfRule({ rule: genRule({ matcher: '' }) }),
      ).toBeNull();
    });
  });

  given(
    'a consumer rule whose slug would name a path outside the intake dir',
    () => {
      ['../x', '', 'A', 'a/b'].forEach((slug) => {
        when(`the matcher is intake:${slug}`, () => {
          then('it is refused, and names the fix', async () => {
            const error = await getError(async () =>
              asCloneExchangeIntakeConsumerOfRule({
                rule: genRule({ matcher: `intake:${slug}` }),
              }),
            );
            expect(error.message).toContain('lowercase words joined by dashes');
            expect(error.message).toMatchSnapshot();
          });
        });
      });
    },
  );

  given('a consumer rule with no valid timeout', () => {
    [0, -5, Number.NaN, Number.POSITIVE_INFINITY].forEach((timeoutSeconds) => {
      when(`the timeout is ${timeoutSeconds}`, () => {
        then('it is refused, and names the fix', async () => {
          const error = await getError(async () =>
            asCloneExchangeIntakeConsumerOfRule({
              rule: genRule({ timeoutSeconds }),
            }),
          );
          expect(error.message).toContain(
            'an intake consumer declares no valid timeout',
          );
          expect(error.message).toMatchSnapshot();
        });
      });
    });
  });
});
