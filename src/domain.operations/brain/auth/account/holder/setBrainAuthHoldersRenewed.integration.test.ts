import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { getOneBrainAuthHolder } from './getOneBrainAuthHolder';
import { setBrainAuthHolder } from './setBrainAuthHolder';
import { setBrainAuthHoldersRenewed } from './setBrainAuthHoldersRenewed';
import { withBrainAuthHolderMutex } from './withBrainAuthHolderMutex';

const grove = new BrainAuthScope({ kind: 'grove', ref: null });
const driver2 = new BrainAuthScope({ kind: 'clone', ref: 'driver2' });

describe('setBrainAuthHoldersRenewed', () => {
  given('[case1] a at the grove and at @:driver2', () => {
    when('[t0] a is renewed', () => {
      const scene = useBeforeAll(async () => {
        const home = genTempDir({ slug: 'brains-auth-renew' });
        for (const scope of [grove, driver2])
          setBrainAuthHolder({
            home,
            brain: 'claude',
            holder: new BrainAuthHolder({
              scope,
              email: 'a@example.com',
              token: 'token.a.old',
            }),
          });
        const renewed = await setBrainAuthHoldersRenewed({
          home,
          brain: 'claude',
          email: 'a@example.com',
          token: 'token.a.new',
        });
        return { home, renewed };
      });

      then(
        'each holder takes the new token, and each scope is reported',
        () => {
          expect(scene.renewed).toHaveLength(2);
          for (const scope of [grove, driver2])
            expect(
              getOneBrainAuthHolder({
                home: scene.home,
                brain: 'claude',
                scope,
              })?.token,
            ).toEqual('token.a.new');
        },
      );
    });
  });

  given(
    '[case2] a at the grove, and a `use` moves the grove to b while the renew waits on its lock (r7)',
    () => {
      when('[t0] a is renewed', () => {
        const scene = useBeforeAll(async () => {
          const home = genTempDir({ slug: 'brains-auth-renew-race' });
          setBrainAuthHolder({
            home,
            brain: 'claude',
            holder: new BrainAuthHolder({
              scope: grove,
              email: 'a@example.com',
              token: 'token.a.old',
            }),
          });

          // the rival takes the grove lock, starts the renew, moves the grove to b, lets go
          const held = await withBrainAuthHolderMutex(
            { home, brain: 'claude', scope: grove },
            async () => {
              const renewAwaited = setBrainAuthHoldersRenewed({
                home,
                brain: 'claude',
                email: 'a@example.com',
                token: 'token.a.new',
              });
              await new Promise((done) => setTimeout(done, 300));
              setBrainAuthHolder({
                home,
                brain: 'claude',
                holder: new BrainAuthHolder({
                  scope: grove,
                  email: 'b@example.com',
                  token: 'token.b',
                }),
              });
              return { renewAwaited };
            },
          );
          const renewed = await held.renewAwaited;
          const holder = getOneBrainAuthHolder({
            home,
            brain: 'claude',
            scope: grove,
          });
          return { renewed, holder };
        });

        then('the grove keeps b, never undone by the renew', () => {
          expect(scene.holder?.email).toEqual('b@example.com');
          expect(scene.holder?.token).toEqual('token.b');
        });

        then('the renew reports no scope it did not rewrite', () => {
          expect(scene.renewed).toEqual([]);
        });
      });
    },
  );
});
