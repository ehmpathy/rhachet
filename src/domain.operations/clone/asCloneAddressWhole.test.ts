import { asCloneAddressWhole } from './asCloneAddressWhole';
import { asCloneRef } from './asCloneRef';

const SERIAL = '5c1f09aa-0000-4000-8000-000000000000';

describe('asCloneAddressWhole', () => {
  test('it has the whole serial, under the sigil of a clone', () => {
    expect(asCloneAddressWhole({ serial: SERIAL })).toEqual(`@:${SERIAL}`);
  });
  test('it reads back as that serial, with no clone here to find', () => {
    expect(
      asCloneRef({ raw: asCloneAddressWhole({ serial: SERIAL }) }),
    ).toEqual({ by: 'serial', serial: SERIAL });
  });
});
