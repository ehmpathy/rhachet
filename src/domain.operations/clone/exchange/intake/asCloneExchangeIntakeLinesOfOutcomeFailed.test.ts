import { given, then, when } from 'test-fns';

import { asCloneExchangeIntakeLinesOfOutcomeFailed } from './asCloneExchangeIntakeLinesOfOutcomeFailed';

const consumer = {
  slug: 'inbox',
  author: 'repo=bhrain/role=collaborator',
  timeout: 'PT5S' as const,
};

describe('asCloneExchangeIntakeLinesOfOutcomeFailed', () => {
  given('a consumer that exited 1', () => {
    when('named', () => {
      const lines = asCloneExchangeIntakeLinesOfOutcomeFailed({
        outcome: {
          consumer,
          handed: 2,
          status: 'failed',
          code: 1,
          cause: null,
          stderr: 'boom\n',
        },
      });
      then('it names the exit, the stderr, and the retry', () => {
        expect(lines[0]).toContain('intake:inbox exited 1');
        expect(lines.join('\n')).toContain('└─ boom');
        expect(lines.join('\n')).toContain('the same records come back');
        expect(lines.at(-1)).toContain(
          'rhx clone intake set --as absorbed --for inbox --through <id>',
        );
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('a consumer that exited 2', () => {
    when('named', () => {
      const lines = asCloneExchangeIntakeLinesOfOutcomeFailed({
        outcome: {
          consumer,
          handed: 1,
          status: 'failed',
          code: 2,
          cause: null,
          stderr: '',
        },
      });
      then('it says a consumer never blocks, and names the fix', () => {
        expect(lines.join('\n')).toContain('blocks = no');
        expect(lines.join('\n')).toContain('onStop rule');
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('a consumer that timed out', () => {
    when('named', () => {
      const lines = asCloneExchangeIntakeLinesOfOutcomeFailed({
        outcome: {
          consumer,
          handed: 1,
          status: 'timeout',
          code: null,
          cause: null,
          stderr: '',
        },
      });
      then('it names the timeout in seconds and the raise fix', () => {
        expect(lines[0]).toContain('timed out after 5s');
        expect(lines.join('\n')).toContain('sent TERM, then KILL');
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('a consumer that did not run', () => {
    when('named, with a cause', () => {
      const lines = asCloneExchangeIntakeLinesOfOutcomeFailed({
        outcome: {
          consumer,
          handed: 3,
          status: 'failed',
          code: null,
          cause: 'spawn /bin/sh ENOENT',
          stderr: '',
        },
      });
      then('it heads "did not run" and names the cause', () => {
        expect(lines[0]).toContain('intake:inbox did not run');
        expect(lines.join('\n')).toContain('cause = spawn /bin/sh ENOENT');
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('a consumer with a long stderr', () => {
    when('named', () => {
      const lines = asCloneExchangeIntakeLinesOfOutcomeFailed({
        outcome: {
          consumer,
          handed: 1,
          status: 'failed',
          code: 1,
          cause: null,
          stderr: 'a\nb\nc\nd\ne\nf\ng\n',
        },
      });
      then('it shows only the last 5 lines', () => {
        const text = lines.join('\n');
        ['c', 'd', 'e', 'f', 'g'].forEach((kept) =>
          expect(text).toMatch(new RegExp(`─ ${kept}(\\n|$)`)),
        );
        expect(text).not.toContain('├─ a\n');
        expect(text).not.toContain('├─ b\n');
      });
    });
  });
});
