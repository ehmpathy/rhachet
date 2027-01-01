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
    description: 'a device code aws no longer knows, as real aws answers it',
    error: asNamedError({ name: 'InvalidGrantException' }),
    expected: 'forgotten',
  },
  {
    description: 'a scope aws refuses for the client',
    error: asNamedError({ name: 'InvalidScopeException' }),
    expected: 'scope-refused',
  },
  {
    description: 'an ask aws refuses as malformed',
    error: asNamedError({ name: 'InvalidRequestException' }),
    expected: 'request-refused',
  },
  {
    description: 'a service fault',
    error: asNamedError({ name: 'InternalServerException' }),
    expected: 'unreachable',
  },
  {
    description:
      'a tls handshake on a cert the box does not trust, as behind a tls proxy',
    error: Object.assign(
      asNamedError({ name: 'Error', code: 'SELF_SIGNED_CERT_IN_CHAIN' }),
      {
        $metadata: { attempts: 1 },
      },
    ),
    expected: 'untrusted',
  },
  {
    description: 'a tls handshake on a cert whose issuer the box lacks',
    error: asNamedError({
      name: 'Error',
      code: 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
    }),
    expected: 'untrusted',
  },
  {
    description:
      'the sdk wrapper of a tls error thrown across a realm, which keeps only its text',
    error: Object.assign(
      new Error(
        'AWS SDK error wrapper for Error: unable to get local issuer certificate',
      ),
      { $metadata: { attempts: 1, totalRetryDelay: 0 } },
    ),
    expected: 'untrusted',
  },
  {
    description:
      'an error whose words name a cert, outside the sdk wrapper, never cast by its words',
    error: new Error('the certificate has expired'),
    expected: null,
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
    error: Object.assign(asNamedError({ name: 'StubUnknownException' }), {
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
