import { ConstraintError } from 'helpful-errors';
import { given, then, useThen, when } from 'test-fns';

import { execInitStep } from './execInitStep';

const ARGS = ['init', '--keys', '--roles', 'surfer'];

/**
 * .what = a step of an init, and what it said on stderr
 *
 * .mock = `console.error`, as a pass-through recorder of the lines it is given, and no part of the
 *         subject under test
 * .why = `execInitStep` says what broke on stderr, a process global, and that is the behavior each case asserts
 *        below. a spy that records what is said is the one way to read it from in-process. it fakes no service:
 *        the real `execInitStep`, and the real `sayInitStepBroke` under it, run
 * .real = the fault with a known fix is read out of process, from a real run of `rhx init`, in
 *         `blackbox/cli/init.keys.acceptance.test.ts` [case6]. no real run yields a defect of ours, so the
 *         other two variants are proven here alone
 */
const execSaid = async (run: () => Promise<unknown>) => {
  const said: unknown[] = [];
  const spy = jest
    .spyOn(console, 'error')
    .mockImplementation((line: unknown) => {
      said.push(line);
    });
  try {
    return {
      faults: await execInitStep({ step: 'the hooks', args: ARGS, run }),
      said,
    };
  } finally {
    spy.mockRestore();
  }
};

/** what was said, as a person reads it: an error by its message, which leads with its class, a line as it is */
const asSaidText = (input: { said: unknown[] }): string =>
  input.said
    .flatMap((line) => [line instanceof Error ? line.message : String(line)])
    .join('\n');

describe('execInitStep', () => {
  given('[case1] a step that goes well', () => {
    when('[t0] it runs', () => {
      const scene = useThen('it runs', async () =>
        execSaid(async () => 'surf'),
      );

      then('no fault is given back, and not a word is said', () => {
        expect(scene.faults).toEqual([]);
        expect(scene.said).toEqual([]);
      });
    });
  });

  given('[case2] a step that breaks with a known fix', () => {
    const error = new ConstraintError('the hook has no command', {
      role: 'surfschool/surfer',
      hint: 'give it one',
    });

    when('[t0] it runs', () => {
      const scene = useThen('it runs', async () =>
        execSaid(async () => {
          throw error;
        }),
      );

      then('the fault is given back', () => {
        expect(scene.faults).toEqual([{ step: 'the hooks', error }]);
      });

      then('it is told with its fix, and the echo of the run', () => {
        const text = asSaidText({ said: scene.said });
        expect(text).toContain('init went on without the hooks');
        expect(text).toContain('give it one');
        expect(text).toContain('[args] init,--keys,--roles,surfer');
        expect(text).toMatchSnapshot();
      });
    });
  });

  given('[case3] a step that breaks with no known fix', () => {
    const error = new TypeError('a slip of ours');

    when('[t0] it runs', () => {
      const scene = useThen('it runs', async () =>
        execSaid(async () => {
          throw error;
        }),
      );

      then('the fault is given back', () => {
        expect(scene.faults).toEqual([{ step: 'the hooks', error }]);
      });

      then('it is told as a defect, and its error has the cause', () => {
        expect(scene.said[0]).toMatchObject({ cause: error });
        const text = asSaidText({ said: scene.said });
        expect(text).toContain('init went on without');
        expect(text).toContain('[args] init,--keys,--roles,surfer');
        expect(text).toMatchSnapshot();
      });
    });
  });

  given('[case4] a step that throws what is no error', () => {
    when('[t0] it runs', () => {
      const scene = useThen('it runs', async () =>
        execSaid(async () => {
          throw 'the tide'; // eslint-disable-line no-throw-literal
        }),
      );

      then('it is told as a defect, and its cause has those words', () => {
        expect(scene.faults).toMatchObject([
          { step: 'the hooks', error: { message: 'the tide' } },
        ]);
        expect(scene.said[0]).toMatchObject({
          cause: { message: 'the tide' },
        });
        expect(asSaidText({ said: scene.said })).toMatchSnapshot();
      });
    });
  });
});
