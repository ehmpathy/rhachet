import { genTempDir, given, then, when } from 'test-fns';

import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllMechQuarantineMarkers } from './getAllMechQuarantineMarkers';

describe('getAllMechQuarantineMarkers', () => {
  given('[case1] a tools dir with two markers and a write in flight', () => {
    when('[t0] the markers are read', () => {
      then('each marker reads once, by key, and the temp is no marker', () => {
        const quarantineDir = genTempDir({ slug: 'mech-markers-two' });
        const toolsDir = join(quarantineDir, 'tools');
        mkdirSync(toolsDir, { recursive: true });
        writeFileSync(join(toolsDir, 'a.b.guard.json'), '{"trips":2}');
        writeFileSync(join(toolsDir, '.this.c.lint.json'), 'not json');
        writeFileSync(join(toolsDir, '.a.b.guard.json.42.ab12.tmp'), '{}');
        const markers = getAllMechQuarantineMarkers({ quarantineDir });
        expect(markers.flatMap((one) => [one.key])).toEqual([
          '.this.c.lint',
          'a.b.guard',
        ]);
        expect(markers[1]!.trips).toEqual(2);
      });
    });
  });

  given(
    '[case2] a marker that a peer lifts between the list and the read',
    () => {
      when('[t0] the markers are read', () => {
        then(
          'the lifted marker reads as absent, never an ENOENT that aborts the sweep',
          () => {
            const quarantineDir = genTempDir({ slug: 'mech-markers-lifted' });
            const toolsDir = join(quarantineDir, 'tools');
            mkdirSync(toolsDir, { recursive: true });
            writeFileSync(join(toolsDir, 'a.b.kept.json'), '{}');

            // a broken link is listed by readdir, and its read meets ENOENT: the race, made still
            symlinkSync(
              join(toolsDir, 'absent.json'),
              join(toolsDir, 'a.b.lifted.json'),
            );
            const markers = getAllMechQuarantineMarkers({ quarantineDir });
            expect(markers.flatMap((one) => [one.key])).toEqual(['a.b.kept']);
          },
        );
      });
    },
  );

  given('[case3] a quarantine dir with no tools dir', () => {
    when('[t0] the markers are read', () => {
      then('there is no marker', () => {
        const quarantineDir = genTempDir({ slug: 'mech-markers-none' });
        expect(getAllMechQuarantineMarkers({ quarantineDir })).toEqual([]);
      });
    });
  });
});
