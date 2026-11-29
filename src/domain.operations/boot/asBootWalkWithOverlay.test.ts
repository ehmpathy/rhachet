import { given, then } from 'test-fns';

import { asBootWalkWithOverlay } from './asBootWalkWithOverlay';

const ROOT = '/repo/.agent/repo=.this/role=any';

describe('asBootWalkWithOverlay', () => {
  given('no overlay', () => {
    then('the walk comes back sorted', () => {
      expect(
        asBootWalkWithOverlay({
          files: [`${ROOT}/b.md`, `${ROOT}/a.md`],
          overlay: null,
          rootDir: ROOT,
          skipDirNames: ['node_modules'],
        }),
      ).toEqual([`${ROOT}/a.md`, `${ROOT}/b.md`]);
    });
  });

  given(
    'an overlay with a new path, a walked path, and paths the walk never reaches',
    () => {
      then('only the new path the walk would reach is added, once', () => {
        expect(
          asBootWalkWithOverlay({
            files: [`${ROOT}/a.md`],
            overlay: new Map([
              [`${ROOT}/a.md`, 'edited'],
              [`${ROOT}/briefs/new.md`, 'new'],
              [`${ROOT}/node_modules/x/y.md`, 'skipped'],
              ['/repo/src/index.ts', 'outside'],
            ]),
            rootDir: ROOT,
            skipDirNames: ['node_modules'],
          }),
        ).toEqual([`${ROOT}/a.md`, `${ROOT}/briefs/new.md`]);
      });
    },
  );
});
