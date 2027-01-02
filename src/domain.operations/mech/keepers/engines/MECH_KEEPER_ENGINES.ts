import type { MechKeeperEngine } from '@src/domain.objects/mech/MechKeeperEngine';

import { mechKeeperEngineDocker } from './docker/mechKeeperEngineDocker';

/**
 * .what = every engine there is
 * .why = the core goes over this list and names none of them, so a second one is a dir more and an entry here
 */
export const MECH_KEEPER_ENGINES: MechKeeperEngine[] = [mechKeeperEngineDocker];
