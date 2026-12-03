import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { delBrainAuthHoldersOfClone } from './delBrainAuthHoldersOfClone';
import { getOneBrainAuthHolder } from './getOneBrainAuthHolder';
import { setBrainAuthHolder } from './setBrainAuthHolder';

const SERIAL = '7f3a0000-0000-0000-0000-000000000000';
const atDriver3 = new BrainAuthScope({ kind: 'clone', ref: 'driver3' });
const atSerial = new BrainAuthScope({ kind: 'clone', ref: SERIAL });
const atDriver4 = new BrainAuthScope({ kind: 'clone', ref: 'driver4' });

describe('delBrainAuthHoldersOfClone', () => {
  given(
    '[case1] copies at a dead clone slug and serial, and one at another clone (case=13 [t3])',
    () => {
      const scene = useBeforeAll(async () => {
        const home = genTempDir({ slug: 'holders-of-clone' });
        [atDriver3, atSerial, atDriver4].forEach((scope) =>
          setBrainAuthHolder({
            home,
            brain: 'claude',
            holder: new BrainAuthHolder({
              scope,
              email: 'c@example.com',
              token: 'placeholder',
            }),
          }),
        );
        return { home };
      });
      const isHeld = (scope: BrainAuthScope) =>
        getOneBrainAuthHolder({ home: scene.home, brain: 'claude', scope }) !==
        null;

      when('[t0] the dead clone is swept', () => {
        const result = useBeforeAll(async () => ({
          swept: delBrainAuthHoldersOfClone({
            home: scene.home,
            clone: { serial: SERIAL, slug: 'driver3' },
            slugsOfClonesKept: [],
          }),
        }));

        then('both of its copies are gone, and each is reported', () => {
          expect(result.swept).toEqual([atDriver3, atSerial]);
          expect(isHeld(atDriver3)).toEqual(false);
          expect(isHeld(atSerial)).toEqual(false);
        });

        then('the copy at another clone stays', () => {
          expect(isHeld(atDriver4)).toEqual(true);
        });
      });

      when('[t1] the same clone is swept again', () => {
        const result = useBeforeAll(async () => ({
          swept: delBrainAuthHoldersOfClone({
            home: scene.home,
            clone: { serial: SERIAL, slug: 'driver3' },
            slugsOfClonesKept: [],
          }),
        }));

        then('naught is swept, and naught fails', () => {
          expect(result.swept).toEqual([]);
        });
      });
    },
  );

  given(
    '[case2] a dead clone whose slug a live clone now carries (F34: a holder is keyed by its ref)',
    () => {
      const scene = useBeforeAll(async () => {
        const home = genTempDir({ slug: 'holders-of-clone-slug-reused' });
        [atDriver3, atSerial].forEach((scope) =>
          setBrainAuthHolder({
            home,
            brain: 'claude',
            holder: new BrainAuthHolder({
              scope,
              email: 'c@example.com',
              token: 'placeholder',
            }),
          }),
        );
        return { home };
      });
      const isHeld = (scope: BrainAuthScope) =>
        getOneBrainAuthHolder({ home: scene.home, brain: 'claude', scope }) !==
        null;

      when('[t0] the dead clone is swept', () => {
        const result = useBeforeAll(async () => ({
          swept: delBrainAuthHoldersOfClone({
            home: scene.home,
            clone: { serial: SERIAL, slug: 'driver3' },
            slugsOfClonesKept: ['driver3'],
          }),
        }));

        then('only the copy at its serial is swept', () => {
          expect(result.swept).toEqual([atSerial]);
          expect(isHeld(atSerial)).toEqual(false);
        });

        then('the live clone keeps the copy at the slug', () => {
          expect(isHeld(atDriver3)).toEqual(true);
        });
      });
    },
  );
});
