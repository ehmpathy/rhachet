import { getLocalTimeZone } from './getLocalTimeZone';

describe('getLocalTimeZone', () => {
  test('the TZ the process began with names the zone it resolves', () => {
    // .note = the jest config sets TZ before the run begins, as a box's env would; the runtime
    //         resolves its zone once, at start, so a TZ set mid-run is not the case this covers
    expect(process.env.TZ).toEqual('UTC');
    expect(getLocalTimeZone()).toEqual('UTC');
  });

  test('the zone is an iana name, never an offset or an abbreviation', () => {
    expect(getLocalTimeZone()).toMatch(/^[A-Za-z_]+(\/[A-Za-z_+-]+)*$/);
  });
});
