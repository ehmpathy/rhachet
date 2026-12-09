import { asDurationWords } from './asDurationWords';

describe('asDurationWords', () => {
  test('under a minute → seconds', () => {
    expect(asDurationWords({ ms: 42_000 })).toEqual('42s');
  });
  test('ten minutes → 10m', () => {
    expect(asDurationWords({ ms: 600_000 })).toEqual('10m');
  });
  test('a sub-second remainder rounds away → 2m 5s', () => {
    expect(asDurationWords({ ms: 125_300 })).toEqual('2m 5s');
  });
});
