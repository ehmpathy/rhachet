import { ConstraintError } from 'helpful-errors';
import { getError } from 'test-fns';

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
  for (const thisCase of TEST_CASES)
    test(`${thisCase.uri} → ${thisCase.segment}, there and back`, () => {
      expect(asPathSegmentOfUri({ uri: thisCase.uri })).toEqual(
        thisCase.segment,
      );
      expect(asUriOfPathSegment({ segment: thisCase.segment })).toEqual(
        thisCase.uri,
      );
    });

  test('the case list has cases', () => {
    expect(TEST_CASES.length).toBeGreaterThan(10);
  });

  test('at 200 bytes it is whole; past them it is cut, and ends in a hash', () => {
    const whole = asPathSegmentOfUri({ uri: 'a'.repeat(200) });
    expect(whole).toEqual('a'.repeat(200));

    const uri = 'a'.repeat(201);
    const cut = asPathSegmentOfUri({ uri });
    expect(cut).toEqual(`${'a'.repeat(183)}~${asFnv64Hex({ text: uri })}`);
    expect(Buffer.byteLength(cut)).toEqual(200);
    expect(asUriOfPathSegment({ segment: cut })).toEqual(null);
  });

  test('two long uris that differ in their last letter alone are two segments', () => {
    const one = asPathSegmentOfUri({ uri: `${'é/'.repeat(80)}a` });
    const two = asPathSegmentOfUri({ uri: `${'é/'.repeat(80)}b` });
    expect(one).not.toEqual(two);
    expect(one.length).toEqual(200);
  });

  test('an empty uri is refused', async () => {
    const error = await getError(async () => asPathSegmentOfUri({ uri: '' }));
    expect(error).toBeInstanceOf(ConstraintError);
  });

  test('a name no uri was made into is no uri', () => {
    expect(asUriOfPathSegment({ segment: 'all' })).toEqual(null);
    expect(asUriOfPathSegment({ segment: '%zz' })).toEqual(null);
    expect(asUriOfPathSegment({ segment: '%2f' })).toEqual(null);
    expect(asUriOfPathSegment({ segment: '' })).toEqual(null);
  });
});
