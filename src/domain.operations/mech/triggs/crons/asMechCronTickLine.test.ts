import { asIsoTimeStamp } from 'iso-time';

import { asMechCronTickLine } from './asMechCronTickLine';

describe('asMechCronTickLine', () => {
  test('a tick is one line of json, an event with no body', () => {
    const tick = asIsoTimeStamp(new Date(Date.UTC(2026, 11, 22, 9, 30)));
    const line = asMechCronTickLine({ tick });
    expect(line.includes('\n')).toEqual(false);
    expect(JSON.parse(line)).toEqual({ exid: tick, kind: 'tick', body: null });
  });
});
