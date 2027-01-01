import { genTempDir, given, then, when } from 'test-fns';

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneMechUnwatchedCause } from './getOneMechUnwatchedCause';

describe('getOneMechUnwatchedCause', () => {
  const dir = genTempDir({ slug: 'mech-unwatched-cause' });
  const put = (name: string, content: Buffer | string): string => {
    const path = join(dir, name);
    writeFileSync(path, content);
    return path;
  };

  // the program that runs this test is one for this box's own cpu
  const ours = readFileSync(process.execPath).subarray(0, 64);
  const ofArm = Buffer.from(ours);
  ofArm.writeUInt16LE(183, 18);

  given('[case1] a gate that said no word', () => {
    when('[t0] it is built for another kind of cpu', () => {
      then('that is why', () => {
        const gate = put('arm', ofArm);
        expect(getOneMechUnwatchedCause({ cause: 'silent', gate })).toEqual(
          'foreign',
        );
      });
    });
    when('[t1] it is for this one, no program, cut short, or gone', () => {
      then('it is silent still', () => {
        for (const gate of [
          put('ours', ours),
          put('text', '#!/bin/sh\nexit 1 # and no more\n'),
          put('cut', ofArm.subarray(0, 10)),
          join(dir, 'gone'),
          null,
        ])
          expect(getOneMechUnwatchedCause({ cause: 'silent', gate })).toEqual(
            'silent',
          );
      });
    });
  });

  given('[case2] a gate that said why', () => {
    when('[t0] it is built for another kind of cpu too', () => {
      then('its own word stands', () => {
        const gate = put('arm-too', ofArm);
        expect(getOneMechUnwatchedCause({ cause: 'no-node', gate })).toEqual(
          'no-node',
        );
      });
    });
  });
});
