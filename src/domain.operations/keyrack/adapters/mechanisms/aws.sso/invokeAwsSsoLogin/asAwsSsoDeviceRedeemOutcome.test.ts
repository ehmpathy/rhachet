import { given, then, when } from 'test-fns';

import { asAwsSsoDeviceRedeemOutcome } from './asAwsSsoDeviceRedeemOutcome';

const asNamedError = (input: { name: string; code?: string }): Error =>
  Object.assign(new Error(`sample ${input.name}`), input);

const TEST_CASES = [
  {
    description: 'a code the sponsor has not approved',
    error: asNamedError({ name: 'AuthorizationPendingException' }),
    expected: 'unapproved',
  },
  {
    description: 'a slow down ask',
    error: asNamedError({ name: 'SlowDownException' }),
    expected: 'slowed',
  },
  {
    description: 'a throttle',
    error: asNamedError({ name: 'ThrottlingException' }),
    expected: 'slowed',
  },
  {
    description: 'a dead code',
    error: asNamedError({ name: 'ExpiredTokenException' }),
    expected: 'expired',
  },
  {
    description: 'a declined code',
    error: asNamedError({ name: 'AccessDeniedException' }),
    expected: 'declined',
  },
  {
    description: 'a client aws no longer knows',
    error: asNamedError({ name: 'InvalidClientException' }),
    expected: 'unregistered',
  },
  {
    description: 'a service fault',
    error: asNamedError({ name: 'InternalServerException' }),
    expected: 'unreachable',
  },
  {
    description: 'a refused connection',
    error: asNamedError({ name: 'Error', code: 'ECONNREFUSED' }),
    expected: 'unreachable',
  },
  {
    description: 'an sdk transport failure, with no http status',
    error: Object.assign(new Error(''), { $metadata: { attempts: 3 } }),
    expected: 'unreachable',
  },
  {
    description: 'an sdk server fault of a name it cannot cast',
    error: Object.assign(asNamedError({ name: 'ServiceUnavailable' }), {
      $fault: 'server',
      $metadata: { httpStatusCode: 503 },
    }),
    expected: 'unreachable',
  },
  {
    description: 'an sdk client fault of a name it cannot cast',
    error: Object.assign(asNamedError({ name: 'InvalidRequestException' }), {
      $fault: 'client',
      $metadata: { httpStatusCode: 400 },
    }),
    expected: null,
  },
  {
    description: 'an error of another kind, left for the caller to rethrow',
    error: asNamedError({ name: 'TypeError' }),
    expected: null,
  },
  {
    description: 'a thrown non-error',
    error: 'a string',
    expected: null,
  },
] as const;

describe('asAwsSsoDeviceRedeemOutcome', () => {
  TEST_CASES.forEach((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the answer is cast', () => {
        then(`the outcome is ${thisCase.expected}`, () => {
          expect(
            asAwsSsoDeviceRedeemOutcome({ error: thisCase.error }),
          ).toEqual(thisCase.expected);
        });
      });
    }),
  );
});
