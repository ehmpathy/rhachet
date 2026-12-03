import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';
import { getUuid } from 'uuid-fns';

import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';
import { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { asBrainAuthScopeLabel } from '@src/domain.operations/brain/auth/account/asBrainAuthScopeLabel';

import { getAllBrainAuthHoldersOrphaned } from './getAllBrainAuthHoldersOrphaned';

/**
 * .what = a holder of c@ at one scope; the token is a placeholder, never a real one
 */
const asHolder = (scope: BrainAuthScope): BrainAuthHolder =>
  new BrainAuthHolder({ scope, email: 'c@example.com', token: 'placeholder' });

describe('getAllBrainAuthHoldersOrphaned', () => {
  given(
    '[case1] holders at a dead clone, a deaf clone, a ref no clone here carries, a gone checkout, and a present one (case=13)',
    () => {
      const scene = useBeforeAll(async () => {
        const repoPath = genTempDir({ slug: 'holders-orphaned' });

        // a socket clone with no server reads DEAD; a socketless clone on this live pid reads DEAF
        await genSampleCloneOndisk({
          repoPath,
          serial: getUuid(),
          slug: 'driver3',
          socketEligible: true,
        });
        await genSampleCloneOndisk({
          repoPath,
          serial: getUuid(),
          slug: 'driver4',
          socketEligible: false,
        });

        const holders = [
          asHolder(new BrainAuthScope({ kind: 'clone', ref: 'driver3' })),
          asHolder(new BrainAuthScope({ kind: 'clone', ref: 'driver4' })),
          asHolder(new BrainAuthScope({ kind: 'clone', ref: 'elsewhere' })),
          asHolder(
            new BrainAuthScope({ kind: 'tree', ref: `${repoPath}/gone` }),
          ),
          asHolder(new BrainAuthScope({ kind: 'tree', ref: repoPath })),
          asHolder(new BrainAuthScope({ kind: 'grove', ref: null })),
        ];
        return { repoPath, holders };
      });

      when('[t0] the orphans are read', () => {
        const result = useBeforeAll(async () => ({
          orphans: await getAllBrainAuthHoldersOrphaned({
            holders: scene.holders,
            repoPath: scene.repoPath,
          }),
        }));

        then(
          'the dead clone and the gone checkout are marked, and naught else',
          () => {
            expect(
              result.orphans
                .map((found) => [
                  asBrainAuthScopeLabel({ scope: found.scope }),
                  found.orphan,
                ])
                .sort(),
            ).toEqual(
              [
                ['clone @:driver3', 'dead'],
                [`tree ${scene.repoPath}/gone`, 'absent'],
              ].sort(),
            );
          },
        );
      });
    },
  );

  given('[case2] a clone holder, outside any repo with clones', () => {
    when('[t0] the orphans are read', () => {
      const result = useBeforeAll(async () => ({
        orphans: await getAllBrainAuthHoldersOrphaned({
          holders: [
            asHolder(new BrainAuthScope({ kind: 'clone', ref: 'driver3' })),
          ],
          repoPath: genTempDir({ slug: 'holders-orphaned-none' }),
        }),
      }));

      then('it is never marked: its clone may live in another repo', () => {
        expect(result.orphans).toEqual([]);
      });
    });
  });
});
