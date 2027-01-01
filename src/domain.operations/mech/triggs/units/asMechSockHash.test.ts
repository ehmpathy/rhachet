import { asMechSockHash } from './asMechSockHash';

describe('asMechSockHash', () => {
  it('is eight hex letters, the same each time, and another for another sock', () => {
    const hash = asMechSockHash({ trigg: 'sock://tide.events' });
    expect(hash).toMatch(/^[0-9a-f]{8}$/);
    expect(asMechSockHash({ trigg: 'sock://tide.events' })).toEqual(hash);
    expect(asMechSockHash({ trigg: 'sock://reef.events' })).not.toEqual(hash);
  });

  it('is what the sockets already on a box are named by', () => {
    expect(asMechSockHash({ trigg: 'sock://tide.events' })).toMatchSnapshot();
  });
});
