import { given, then, when } from 'test-fns';

import { genMockKeyrackHostManifest } from '@src/.test/assets/genMockKeyrackHostManifest';

import { getAllKeyrackProbeAddresses } from './getAllKeyrackProbeAddresses';
import { getAllKeyrackProbeSlugs } from './getAllKeyrackProbeSlugs';
import { getAllKeyrackReachesForSlug } from './getAllKeyrackReachesForSlug';

describe('getAllKeyrackProbeSlugs', () => {
  given('[case1] a slug at a specific env', () => {
    when('[t0] the shots are listed', () => {
      const slugs = getAllKeyrackProbeSlugs({ slug: 'testorg.prep.MY_KEY' });

      then('the slug as asked is shot 1', () => {
        expect(slugs[0]).toEqual('testorg.prep.MY_KEY');
      });

      then('its env=all twin is shot 2', () => {
        expect(slugs[1]).toEqual('testorg.all.MY_KEY');
      });

      then('its org=@all twin is shot 3', () => {
        expect(slugs[2]).toEqual('@all.prep.MY_KEY');
      });

      then('its org=@all, env=all twin is shot 4, the last', () => {
        expect(slugs[3]).toEqual('@all.all.MY_KEY');
      });

      then('there are exactly four shots, most specific first', () => {
        expect(slugs).toEqual([
          'testorg.prep.MY_KEY',
          'testorg.all.MY_KEY',
          '@all.prep.MY_KEY',
          '@all.all.MY_KEY',
        ]);
      });
    });
  });

  given('[case2] a slug already declared at env=all', () => {
    when('[t0] the shots are listed', () => {
      const slugs = getAllKeyrackProbeSlugs({ slug: 'testorg.all.MY_KEY' });

      then(
        'it yields itself, then its org=@all twin — never a duplicate',
        () => {
          expect(slugs).toEqual(['testorg.all.MY_KEY', '@all.all.MY_KEY']);
        },
      );
    });
  });

  given('[case3] a machine-wide slug', () => {
    when('[t0] the shots are listed', () => {
      const slugs = getAllKeyrackProbeSlugs({ slug: '@all.prep.MY_KEY' });

      then('it yields itself and its env=all twin, unchanged', () => {
        expect(slugs).toEqual(['@all.prep.MY_KEY', '@all.all.MY_KEY']);
      });
    });
  });

  given('[case4] a slug that names no org', () => {
    when('[t0] the key name is bare', () => {
      const slugs = getAllKeyrackProbeSlugs({ slug: 'MY_KEY' });

      then('it yields only itself', () => {
        expect(slugs).toEqual(['MY_KEY']);
      });
    });

    when('[t1] the env segment is not a valid env', () => {
      const slugs = getAllKeyrackProbeSlugs({ slug: 'my.api.KEY' });

      then(
        'no @all shot is added — the @all shots gate on a repo-bound slug',
        () => {
          expect(slugs).toEqual(['my.api.KEY', 'my.all.KEY']);
        },
      );
    });
  });

  given('[case5] an org whose name starts with @all', () => {
    when('[t0] the shots are listed', () => {
      const slugs = getAllKeyrackProbeSlugs({ slug: '@allstar.test.MY_KEY' });

      then('it is a real org, so it walks all four shots', () => {
        expect(slugs).toEqual([
          '@allstar.test.MY_KEY',
          '@allstar.all.MY_KEY',
          '@all.test.MY_KEY',
          '@all.all.MY_KEY',
        ]);
      });
    });
  });

  given('[case6] a sudo slug', () => {
    when('[t0] the shots are listed', () => {
      const slugs = getAllKeyrackProbeSlugs({ slug: 'testorg.sudo.MY_KEY' });

      then('it walks the same four shots as any env', () => {
        expect(slugs).toEqual([
          'testorg.sudo.MY_KEY',
          'testorg.all.MY_KEY',
          '@all.sudo.MY_KEY',
          '@all.all.MY_KEY',
        ]);
      });
    });
  });

  /**
   * ⚠️ the reason this leaf exists at all: the LOOKUP and the ENUMERATION must walk the same
   * shots, or a bulk unlock enumerates fewer reaches than the lookup would go on to answer at.
   * the cases below hold the two against each other directly, so the agreement is clamped by a
   * test rather than promised by a comment
   */
  given('[case7] one key held at a reach under its env=all twin ONLY', () => {
    const hostManifest = genMockKeyrackHostManifest({
      hosts: {
        'testorg.all.MY_KEY@casey@ahction.com': {
          slug: 'testorg.all.MY_KEY',
          reach: { exid: 'casey@ahction.com' },
          vault: 'os.direct',
        },
      },
    });

    when('[t0] the enumeration is asked at the SPECIFIC env', () => {
      const reaches = getAllKeyrackReachesForSlug({
        hosts: hostManifest.hosts,
        slug: 'testorg.prep.MY_KEY',
      });

      then('it finds the reach held under the twin', () => {
        expect(reaches.map((reach) => reach.exid)).toEqual([
          'casey@ahction.com',
        ]);
      });
    });

    when('[t1] the lookup is asked at the SAME specific env', () => {
      const addresses = getAllKeyrackProbeAddresses({
        slug: 'testorg.prep.MY_KEY',
        reach: { exid: 'casey@ahction.com' },
      });

      then('it probes an address the manifest actually holds', () => {
        const held = addresses.filter(
          (probe) => hostManifest.hosts[probe.address],
        );
        expect(held.length).toEqual(1);
      });

      then(
        'so the enumeration never over-promises what the lookup can serve',
        () => {
          // the guarantee, stated as a comparison rather than as prose: every slug the
          // enumeration considers is a slug the lookup also probes
          const slugsEnumerated = getAllKeyrackProbeSlugs({
            slug: 'testorg.prep.MY_KEY',
          });
          expect(addresses.map((probe) => probe.slug)).toEqual(slugsEnumerated);
        },
      );
    });
  });

  given('[case8] one key held at a reach under its org=@all twin ONLY', () => {
    const hostManifest = genMockKeyrackHostManifest({
      hosts: {
        '@all.prep.MY_KEY@casey@ahction.com': {
          slug: '@all.prep.MY_KEY',
          reach: { exid: 'casey@ahction.com' },
          vault: 'os.direct',
        },
      },
    });

    when('[t0] the enumeration is asked for a real org', () => {
      const reaches = getAllKeyrackReachesForSlug({
        hosts: hostManifest.hosts,
        slug: 'testorg.prep.MY_KEY',
      });

      then('it finds the reach held under the @all twin', () => {
        expect(reaches.map((reach) => reach.exid)).toEqual([
          'casey@ahction.com',
        ]);
      });
    });

    when('[t1] the lookup is asked for the same org', () => {
      const addresses = getAllKeyrackProbeAddresses({
        slug: 'testorg.prep.MY_KEY',
        reach: { exid: 'casey@ahction.com' },
      });

      then('it probes the address the manifest holds', () => {
        const held = addresses.filter(
          (probe) => hostManifest.hosts[probe.address],
        );
        expect(held.map((probe) => probe.slug)).toEqual(['@all.prep.MY_KEY']);
      });
    });
  });
});
