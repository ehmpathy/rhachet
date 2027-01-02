import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { findsertAgentEphemeralGitignore } from '@src/domain.operations/invoke/link/findsertAgentEphemeralGitignore';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asMechTreeHash } from '@src/domain.operations/mech/tree/asMechTreeHash';
import { getOwnRhachetVersion } from '@src/domain.operations/upgrade/getOwnRhachetVersion';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { realpathSync } from 'node:fs';
import { join } from 'node:path';
import { asMechBudgetsText } from './asMechBudgetsText';
import { asMechCachePath } from './asMechCachePath';
import { asMechNodesOfTree } from './asMechNodesOfTree';
import { getAllMechsOfRepo, type MechsOfRepo } from './getAllMechsOfRepo';

/**
 * .what = every manifest here → the flat file that the gate reads, and each fault there was
 * .why = a budget binds only once it is in that file. so what is sound is written whatever else is not:
 *   a fault is in the list that comes back, and in the file, and never a throw (`[i020]`)
 *
 * .note = two compiles at once write the same, since each reads the same files
 */
export const setMechBudgetsFile = async (
  _input: Record<string, never>,
  context: ContextCli,
): Promise<{
  path: string;
  faults: MechManifestFault[];

  /** all that it was made from */
  mechs: MechsOfRepo;
}> => {
  const { gitroot } = context;

  // the cache's own dir first, since it is in a dir whose change is looked for
  findsertAgentEphemeralGitignore({
    dir: join(gitroot, '.agent', '.cache'),
    kind: 'cache',
  });
  const read = await getAllMechsOfRepo({}, context);
  const { roles, boxes, faults } = read;

  // write the words first: the flat file is what says that all of it is done
  setFileAtomic({
    path: asMechCachePath({ gitroot, of: 'manifests' }),
    content: `${JSON.stringify(read.textsNext, null, 2)}\n`,
  });
  const path = asMechCachePath({ gitroot, of: 'budgets' });
  const tree = asMechTreeHash({ path: realpathSync(gitroot) });
  setFileAtomic({
    path,
    content: asMechBudgetsText({
      rhachet: getOwnRhachetVersion(),
      tree,
      sources: read.sources,
      chosen: read.chosen,
      bans: Array.from(read.bans, ({ source, reason }) => ({
        trigg: source,
        reason,
      })),
      sums: [
        ...Array.from(roles, ({ ref, mechs }) => ({
          ref,
          budget: mechs.budget.sum,
        })),
        { ref: null, budget: read.repoBudget.sum },
      ],
      nodes: asMechNodesOfTree({
        tree,
        roles: Array.from(roles, ({ ref }) => ({
          ref,
          keepers: boxes.flatMap(({ address }) =>
            isMechOfRole({ address, ref }) ? [address] : [],
          ),
        })),
      }),
      boxes,
      faults,
    }),
  });
  return { path, faults, mechs: read };
};

const isMechOfRole = (input: {
  address: string;
  ref: RoleLinkRef;
}): boolean => {
  const mech = asMechOfAddress(input);
  return mech?.repo === input.ref.repo && mech.role === input.ref.role;
};
