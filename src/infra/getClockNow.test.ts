import { getClockNow } from './getClockNow';

describe('getClockNow', () => {
  test('it reads Date.now, so a test that moves Date.now moves the clock', () => {
    const at = Date.parse('2027-01-01T10:00:00.000Z');
    const spy = jest.spyOn(Date, 'now').mockReturnValue(at);
    try {
      expect(Date.parse(getClockNow())).toEqual(at);
    } finally {
      spy.mockRestore();
    }
  });

  test('it yields a utc iso stamp', () => {
    expect(getClockNow()).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/,
    );
  });
});
