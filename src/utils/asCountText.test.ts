import { asCountText } from './asCountText';

describe('asCountText', () => {
  it('has an `s` on each count but one', () => {
    expect(asCountText({ count: 0, of: 'call' })).toEqual('0 calls');
    expect(asCountText({ count: 1, of: 'call' })).toEqual('1 call');
    expect(asCountText({ count: 2, of: 'call' })).toEqual('2 calls');
  });
});
