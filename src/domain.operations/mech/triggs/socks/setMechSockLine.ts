import { type IsoDuration, toMilliseconds } from 'iso-time';

import { daoMechSockLink } from '@src/access/daos/daoMechSockLink';
import type { MechSockEventRecord } from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechSockReply } from '@src/domain.objects/mech/MechSockReply';
import type { MechSockWakeSent } from '@src/domain.objects/mech/MechSockWakeSent';
import { getOneLineReplyOfSocket } from '@src/infra/socket/getOneLineReplyOfSocket';

import { randomInt } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { asMechSockReplyOfLine } from './asMechSockReplyOfLine';
import { asMechSockSentLine } from './asMechSockSentLine';

/** how long till a sender tries again, in ms: not all at the same moment, or the same ones would lose each time */
const AGAIN = { least: 50, most: 150 };

/**
 * .what = one line to a sock, sent till someone answers it
 * .why = a sock has as many wakes at once as systemd allows it, and one more is let go with no word. to send again
 *   is safe: an event that was kept is a `repeat`, and any other line asks for no more than it did (F178, F309)
 *
 * .note = `no-sock`: no one listens there. a sock on its way is tried on for, where `atAbsent` says so
 * .note = `no-reply`: the time is up, and no one can say whether it was heard
 */
export const setMechSockLine = async (
  input: {
    trigg: MechSockEventRecord['trigg'];
    sent: MechSockWakeSent;
    wait: IsoDuration;

    /** asked once, as none is found there: is one on its way? */
    atAbsent: () => Promise<'wait' | 'give-up'>;
  },
  context: { tree: { tree: string } },
): Promise<
  | { reply: MechSockReply; lack: null }
  | { reply: null; lack: 'no-sock' | 'no-reply' }
> => {
  const { trigg, sent, wait } = input;
  const line = asMechSockSentLine({ sent });
  const until = performance.now() + toMilliseconds(wait);
  let asked: 'wait' | 'give-up' | null = null;
  for (;;) {
    const path = daoMechSockLink.get.one({ tree: context.tree.tree, trigg });
    const got = path
      ? await getOneLineReplyOfSocket({
          path,
          line,
          wait: { milliseconds: Math.max(0, until - performance.now()) },
        })
      : ({ reply: null, lack: 'absent' } as const);
    const reply =
      got.lack === null ? asMechSockReplyOfLine({ line: got.reply }) : null;

    // a unit that names no trigg for whom it is for may be written anew at any moment
    const isAbsent =
      got.lack === 'absent' ||
      (reply?.word === 'refused' && reply.cause === 'no-sock');
    if (reply && !isAbsent) return { reply, lack: null };
    if (isAbsent) {
      asked ??= await input.atAbsent();
      if (asked === 'give-up') return { reply: null, lack: 'no-sock' };
    }
    const pause = randomInt(AGAIN.least, AGAIN.most);
    if (performance.now() + pause >= until)
      return { reply: null, lack: isAbsent ? 'no-sock' : 'no-reply' };
    await sleep(pause);
  }
};
