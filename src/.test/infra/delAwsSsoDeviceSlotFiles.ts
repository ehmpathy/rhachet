import {
  type AwsSsoDeviceLoginSlot,
  daoAwsSsoDeviceLogin,
} from '@src/access/daos/daoAwsSsoDeviceLogin';
import { delFileSync } from '@src/infra/filesystem/delFileSync';

/**
 * .what = remove every file of a slot: the record, a bare claim, and a redeem claim
 * .why = a test clears the slot between two cases; production never wipes a slot whole, since
 *        it would remove a file a peer put there
 */
export const delAwsSsoDeviceSlotFiles = (input: {
  slot: AwsSsoDeviceLoginSlot;
}): void => {
  const paths = daoAwsSsoDeviceLogin.getOnePaths(input.slot);
  delFileSync({ path: paths.record });
  delFileSync({ path: paths.redeem });
};
