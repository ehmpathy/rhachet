import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asAwsSsoLoginSpawnError } from './asAwsSsoLoginSpawnError';

/**
 * .what = a node spawn fault, with the errno node attaches
 */
const genSpawnFault = (input: { code: string | null }): Error =>
  Object.assign(new Error(`spawn aws ${input.code ?? 'fault'}`), {
    ...(input.code ? { code: input.code } : {}),
  });

const TEST_CASES = [
  {
    description: 'no aws binary on PATH (ENOENT)',
    given: { code: 'ENOENT' },
    expected: { kind: ConstraintError, hasHint: true },
  },
  {
    description: 'an aws binary that cannot be run (EACCES)',
    given: { code: 'EACCES' },
    expected: { kind: ConstraintError, hasHint: true },
  },
  {
    description: 'the box is out of file handles (EMFILE)',
    given: { code: 'EMFILE' },
    expected: { kind: MalfunctionError, hasHint: false },
  },
  {
    description: 'a fault with no errno at all',
    given: { code: null },
    expected: { kind: MalfunctionError, hasHint: false },
  },
] as const;

describe('asAwsSsoLoginSpawnError', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the fault is cast', () => {
        const error = asAwsSsoLoginSpawnError({
          profileName: 'acme.prod',
          error: genSpawnFault(thisCase.given),
        });

        then(`it is a ${thisCase.expected.kind.name}`, () => {
          expect(error).toBeInstanceOf(thisCase.expected.kind);
          expect(error.message).toContain('aws cli could not be started');
        });

        then('it carries the errno, the reason, and the cause', () => {
          expect(error.metadata).toMatchObject({
            profileName: 'acme.prod',
            errno: thisCase.given.code,
            reason: expect.stringContaining('spawn aws'),
          });
        });

        then(
          thisCase.expected.hasHint
            ? 'it names the install as the fix'
            : 'it names no install, since an install would not fix it',
          () => {
            expect(error.metadata?.['hint'] !== undefined).toEqual(
              thisCase.expected.hasHint,
            );
          },
        );
      });
    }),
  );
});
