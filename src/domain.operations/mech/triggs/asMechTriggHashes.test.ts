import { asMechTriggHashes } from './asMechTriggHashes';

const SOCK = {
  kind: 'sock' as const,
  source: 'sock://tide.events',
  invoke: 'rhx tide.log',
  filter: 'high|low',
};

describe('asMechTriggHashes', () => {
  const hashes = asMechTriggHashes({ declared: SOCK });

  it('is the same for the same declaration', () => {
    expect(asMechTriggHashes({ declared: { ...SOCK } })).toEqual(hashes);
    expect(hashes).toMatchSnapshot();
  });

  it('tells an edit of the source or of the call by the one, of the filter by the other', () => {
    const edits = {
      source: asMechTriggHashes({
        declared: { ...SOCK, source: 'sock://reef.events' },
      }),
      invoke: asMechTriggHashes({
        declared: { ...SOCK, invoke: 'rhx reef.log' },
      }),
      filter: asMechTriggHashes({ declared: { ...SOCK, filter: null } }),
    };
    expect(edits.source.call8).not.toEqual(hashes.call8);
    expect(edits.source.filter8).toEqual(hashes.filter8);
    expect(edits.invoke.call8).not.toEqual(hashes.call8);
    expect(edits.filter.call8).toEqual(hashes.call8);
    expect(edits.filter.filter8).not.toEqual(hashes.filter8);
  });

  it('has no filter for a cron', () => {
    const cron = { ...SOCK, kind: 'cron' as const, filter: null };
    expect(asMechTriggHashes({ declared: cron }).filter8).toEqual(null);
  });
});
