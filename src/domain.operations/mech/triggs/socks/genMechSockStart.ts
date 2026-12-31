import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import { getAllBinPathsOf } from '@src/infra/bin/getAllBinPathsOf';

import { spawn } from 'node:child_process';
import {
  execMechSockPairOwed,
  type MechSockPairDid,
} from './execMechSockPairOwed';
import type { ContextMechSockStart } from './execMechSockRound';

/**
 * .what = the exit by which a wake of one pair says what came of it
 *
 * .note = one that died says `neither`: its events are owed still, by their files
 */
export const MECH_SOCK_PAIR_EXITS: Record<MechSockPairDid, number> = {
  began: 0,
  'no-room': 2,
  neither: 1,
};

/** the word a flag has for the worktree itself, where a clone has its serial */
export const MECH_SOCK_FOR_TREE = 'tree';

/**
 * .what = how a wake has a pair run: in this very process, or in one of its own
 * .why = an invocation is waited on with no turn of the event loop. so two at once are two processes
 */
export const genMechSockStart = (
  context: ContextMechSock & { tell: (said: string) => void },
): ContextMechSockStart => ({
  here: (pair) => execMechSockPairOwed(pair, context),
  apart: ({ recipient, trigg8, word }) =>
    new Promise((done) => {
      const [bin = ''] = getAllBinPathsOf({ name: 'run.bun' });
      const child = spawn(
        bin,
        [
          ...['mech', 'wake'],
          ...['--trigg', recipient.trigg],
          ...['--trigg8', trigg8],
          ...['--tree', context.places.tree.tree],
          ...['--for', recipient.clone ?? MECH_SOCK_FOR_TREE],
          ...['--sent', word],
        ],
        { env: process.env, stdio: ['ignore', 'inherit', 'inherit'] },
      );
      child.once('error', (error) => {
        context.tell(
          `💥 MalfunctionError: a wake didn't start\n   └─ ${error.message}\n`,
        );
        done('neither');
      });
      child.once('exit', (code) => done(asDidOfExit({ code })));
    }),
});

/** null where a signal ended it */
const asDidOfExit = (input: { code: number | null }): MechSockPairDid => {
  if (input.code === MECH_SOCK_PAIR_EXITS.began) return 'began';
  if (input.code === MECH_SOCK_PAIR_EXITS['no-room']) return 'no-room';
  return 'neither';
};
