import { ConstraintError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asPathSegmentOfUri } from './asPathSegmentOfUri';
import { asUriOfPathSegment } from './asUriOfPathSegment';

/** the one case list, by which the gate is tested as well */
const TEST_CASES = readFileSync(
  join(__dirname, '../../.test/assets/mech/pathSegments.tsv'),
  'utf-8',
)
  .split('\n')
  .filter((line) => line !== '')
  .flatMap((line) => {
    const [uri = '', segment = ''] = line.split('\t');
    return [{ uri, segment }];
  });

describe('asPathSegmentOfUri', () => {
  given('[case1] the one case list', () => {
    when('[t0] it is read', () => {
      then('it has cases', () => {
        expect(TEST_CASES.length).toBeGreaterThan(10);
      });
    });
  });

  TEST_CASES.forEach((thisCase, index) =>
    given(`[case${index + 2}] ${thisCase.uri} → ${thisCase.segment}`, () => {
      when('[t0] it goes there and back', () => {
        then('each way is as the list says', () => {
          expect(asPathSegmentOfUri({ uri: thisCase.uri })).toEqual(
            thisCase.segment,
          );
          expect(asUriOfPathSegment({ segment: thisCase.segment })).toEqual(
            thisCase.uri,
          );
        });
      });
    }),
  );

  given('[case100] a uri of 200 bytes, and one past them', () => {
    when('[t0] each is made a segment', () => {
      then(
        'at 200 bytes it is whole; past them it is cut, and ends in a hash',
        () => {
          const whole = asPathSegmentOfUri({ uri: 'a'.repeat(200) });
          expect(whole).toEqual('a'.repeat(200));

          const uri = 'a'.repeat(201);
          const cut = asPathSegmentOfUri({ uri });
          expect(cut).toEqual(
            `${'a'.repeat(183)}~${asFnv64Hex({ text: uri })}`,
          );
          expect(Buffer.byteLength(cut)).toEqual(200);
          expect(asUriOfPathSegment({ segment: cut })).toEqual(null);
        },
      );
    });
  });

  given(
    '[case101] two long uris that differ in their last letter alone',
    () => {
      when('[t0] each is made a segment', () => {
        then('they are two segments', () => {
          const one = asPathSegmentOfUri({ uri: `${'é/'.repeat(80)}a` });
          const two = asPathSegmentOfUri({ uri: `${'é/'.repeat(80)}b` });
          expect(one).not.toEqual(two);
          expect(one.length).toEqual(200);
        });
      });
    },
  );

  given('[case102] an empty uri', () => {
    when('[t0] it is made a segment', () => {
      then('it is refused', async () => {
        const error = await getError(async () =>
          asPathSegmentOfUri({ uri: '' }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
      });
    });
  });

  given('[case103] a name no uri was made into', () => {
    when('[t0] it is made a uri', () => {
      then('it is no uri', () => {
        expect(asUriOfPathSegment({ segment: 'all' })).toEqual(null);
        expect(asUriOfPathSegment({ segment: '%zz' })).toEqual(null);
        expect(asUriOfPathSegment({ segment: '%2f' })).toEqual(null);
        expect(asUriOfPathSegment({ segment: '' })).toEqual(null);
      });
    });
  });
});
