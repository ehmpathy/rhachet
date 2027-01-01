import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';

import { rmSync } from 'node:fs';
import { connect } from 'node:net';
import { userInfo } from 'node:os';
import { join } from 'node:path';

/** a relay that made its dir this long ago, in ms, has its socket open by now */
const OPENED_WITHIN = 60_000;

/**
 * .what = take away each relay's dir whose relay is dead
 * .why = a relay that is ended by a signal can't take its own dir away, and a runtime dir is ram. so the next one does
 *
 * .note = dead is one whose socket refuses a call, as the kernel has it of a socket that no one has open. that is
 *   right of a relay in another container too, where a pid would not be. whatever else a call comes to, the dir stays
 * .note = a name of its own per relay, never one per keeper: two invocations of one keeper may be at work at once,
 *   and each has a relay
 */
export const delDockerRelayDirsOfDead = async (input: {
  /** where those dirs are */
  at: string;
  socket: string;
}): Promise<void> => {
  const { uid } = userInfo();
  const before = Date.now() - OPENED_WITHIN;
  for (const name of getAllDirEntriesOrNone({ dir: input.at })) {
    if (!/^rhachet\.\w{6}$/.test(name)) continue;
    const dir = join(input.at, name);
    const stat = getFileStatOrNull({ path: dir });
    if (!stat?.isDirectory() || stat.uid !== uid) continue;
    if (stat.mtimeMs > before) continue;
    const answer = await getSocketAnswer({ path: join(dir, input.socket) });
    if (answer === 'ECONNREFUSED')
      rmSync(dir, { recursive: true, force: true });
  }
};

/** `open`, or the code of why not */
const getSocketAnswer = (input: { path: string }): Promise<string | null> =>
  new Promise((done) => {
    const line = connect({ path: input.path });
    line.once('connect', () => {
      line.destroy();
      done('open');
    });
    line.once('error', (error) => done(asErrnoCode({ error })));
  });
