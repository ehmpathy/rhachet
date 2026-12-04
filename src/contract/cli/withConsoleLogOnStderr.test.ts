import { getError, given, then, when } from 'test-fns';

import { withConsoleLogOnStderr } from './withConsoleLogOnStderr';

describe('withConsoleLogOnStderr', () => {
  const logBefore = console.log;
  const errorBefore = console.error;
  const streams = { out: [] as string[], err: [] as string[] };
  beforeEach(() => {
    streams.out = [];
    streams.err = [];
    console.log = (line: unknown) => streams.out.push(String(line));
    console.error = (line: unknown) => streams.err.push(String(line));
  });
  afterEach(() => {
    console.log = logBefore;
    console.error = errorBefore;
  });

  given('[case1] stdout is a payload', () => {
    when('[t0] the body logs a tree', () => {
      then('the tree reaches stderr, and stdout stays clean', async () => {
        const result = await withConsoleLogOnStderr({
          isStdoutPayload: true,
          body: async () => {
            console.log('🔓 keyrack unlock');
            return 'grant';
          },
        });
        expect(result).toEqual('grant');
        expect(streams.out).toEqual([]);
        expect(streams.err).toEqual(['🔓 keyrack unlock']);
      });

      then('console.log is restored after the body', async () => {
        await withConsoleLogOnStderr({
          isStdoutPayload: true,
          body: async () => undefined,
        });
        console.log('the payload');
        expect(streams.out).toEqual(['the payload']);
      });
    });

    when('[t1] the body throws', () => {
      then(
        'the error passes through, and console.log is restored',
        async () => {
          const error = await getError(
            withConsoleLogOnStderr({
              isStdoutPayload: true,
              body: async () => {
                throw new Error('sso login awaits approval');
              },
            }),
          );
          expect(error.message).toEqual('sso login awaits approval');
          console.log('after');
          expect(streams.out).toEqual(['after']);
        },
      );
    });
  });

  given('[case2] stdout is the human report', () => {
    when('[t0] the body logs a tree', () => {
      then('the tree stays on stdout', async () => {
        await withConsoleLogOnStderr({
          isStdoutPayload: false,
          body: async () => {
            console.log('🔓 keyrack unlock');
          },
        });
        expect(streams.out).toEqual(['🔓 keyrack unlock']);
        expect(streams.err).toEqual([]);
      });
    });
  });
});
