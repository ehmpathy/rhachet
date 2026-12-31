import {
  MECH_SOCK_WORDS,
  type MechSockWord,
} from '@src/domain.objects/mech/MechSockWakeSent';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';

/**
 * .what = the words that wakes left for whoever is at a pair of trigg and recipient: an empty file each, beside
 *   the pair's lock
 * .why = a wake that finds the lock taken ends. what it was sent for is then for the one at work to do (F307)
 */
export const daoMechSockPairMark = {
  get: {
    all: (input: { lock: string }): MechSockWord[] =>
      MECH_SOCK_WORDS.filter(
        (word) => getFileStatOrNull({ path: `${input.lock}.${word}` }) !== null,
      ),
  },
  set: {
    findsert: (input: { lock: string; word: MechSockWord }): void =>
      setFileAtomic(
        { path: `${input.lock}.${input.word}`, content: '' },
        { mode: 0o600 },
      ),
  },
  del: (input: { lock: string; word: MechSockWord }): void =>
    delFileSync({ path: `${input.lock}.${input.word}` }),
};
