import type { IsoDuration } from 'iso-time';

import { daoMechSockLink } from '@src/access/daos/daoMechSockLink';
import { MECH_SOCKS_DIR } from '@src/domain.objects/mech/MECH_SOCKS_DIR';
import type { MechUnit } from '@src/domain.objects/mech/MechUnit';
import { findsertAgentEphemeralGitignore } from '@src/domain.operations/invoke/link/findsertAgentEphemeralGitignore';
import { execSystemctlUser } from '@src/infra/systemd/execSystemctlUser';

import { basename, join } from 'node:path';
import { asMechUnitName } from './asMechUnitName';

/**
 * .what = beside each sock's events, a link to the socket that systemd listens at; and none for a sock that is gone
 * .why = whoever sends to a sock finds it by that link alone, a feeder in any language too
 *
 * .note = where a socket is, systemd is asked: its runtime dir is its own, and may not be the caller's
 */
export const setMechSockLinks = async (
  input: { units: MechUnit[] },
  context: {
    tree: { tree: string; tree8: string };
    path: string;
    wait: IsoDuration;
  },
): Promise<void> => {
  const { tree, tree8 } = context.tree;
  const socks = input.units.filter(({ kind }) => kind === 'sock');
  daoMechSockLink.del.allBut({
    tree,
    triggs: socks.flatMap(({ trigg }) => [trigg]),
  });
  for (const unit of socks) {
    const { trigg } = unit;
    const name = asMechUnitName({ tree8, unit });
    const target = daoMechSockLink.get.one({ tree, trigg });
    if (target && basename(target) === `${name}.sock`) continue;
    const { stdout } = await execSystemctlUser({
      args: ['show', '-p', 'Listen', '--value', `${name}.socket`],
      path: context.path,
      wait: context.wait,
    });
    const [, found] = /^(\/.+) \(Stream\)$/m.exec(stdout) ?? [];
    if (!found) continue;
    findsertAgentEphemeralGitignore({
      dir: join(tree, MECH_SOCKS_DIR),
      kind: 'cache',
    });
    daoMechSockLink.set.upsert({ tree, trigg, target: found });
  }
};
