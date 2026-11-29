import { asEpochSecondsOfIsoTimeStamp } from './asEpochSecondsOfIsoTimeStamp';
import { asIsoTimeStampOfEpochSeconds } from './asIsoTimeStampOfEpochSeconds';

describe('asEpochSecondsOfIsoTimeStamp', () => {
  test('reads an instant as epoch seconds, fractions kept', () => {
    expect(
      asEpochSecondsOfIsoTimeStamp({ at: '2026-11-29T00:00:00.500Z' }),
    ).toEqual(1795910400.5);
  });

  test('round-trips with asIsoTimeStampOfEpochSeconds', () => {
    const at = asIsoTimeStampOfEpochSeconds({ seconds: 1795910400 });
    expect(at).not.toBeNull();
    expect(asEpochSecondsOfIsoTimeStamp({ at: at! })).toEqual(1795910400);
  });
});
