import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { join } from 'node:path';

/**
 * .what = a sock's trigg that waits at one width: for a place there, or for one invocation to be over
 */
export interface MechRoomWanted {
  /** the width, by its dir's name: a long one is cut, so it is compared, and never read back */
  segment: string;
  trigg8: string;

  /** the one invocation it waits on, by slug; null where any place that frees will do */
  invocation: string | null;
  path: string;
}

/**
 * .what = who waits where, one empty file each, beside the places of that width
 * .why = no process of ours waits for a place. so whoever leaves one finds here whom to wake (F301)
 *
 * .note = a gate leaves a name too, as it finds no place, and looks for them as its invocation is over: `width.rs`
 * .note = a wake alone takes one away, and never whoever sends to it. so a line that no one heard loses naught
 */
export const daoMechRoomWanted = {
  get: {
    all: (input: { runtime: string }): MechRoomWanted[] => {
      const dir = join(input.runtime, 'places');
      return getAllDirEntriesOrNone({ dir }).flatMap((segment) => {
        const wanted = join(dir, segment, 'wanted');
        return getAllDirEntriesOrNone({ dir: wanted }).flatMap((name) => {
          const [, trigg8, , invocation] =
            /^([0-9a-f]{8})(\.(.+))?$/.exec(name) ?? [];
          if (!trigg8) return [];
          const path = join(wanted, name);
          return [{ segment, trigg8, invocation: invocation ?? null, path }];
        });
      });
    },
  },
  set: {
    findsert: (input: {
      runtime: string;
      width: string;
      trigg8: string;
      invocation: string | null;
    }): void => {
      const { trigg8, invocation } = input;
      const name = invocation === null ? trigg8 : `${trigg8}.${invocation}`;
      const dir = join(input.runtime, 'places');
      setFileAtomic(
        {
          path: join(
            dir,
            asPathSegmentOfUri({ uri: input.width }),
            'wanted',
            name,
          ),
          content: '',
        },
        { mode: 0o600 },
      );
    },
  },
  del: (input: { path: string }): void => delFileSync(input),
};
