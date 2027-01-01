import {
  type AwsSsoDeviceLogin,
  type AwsSsoDeviceLoginSlot,
  daoAwsSsoDeviceLogin,
} from '@src/access/daos/daoAwsSsoDeviceLogin';
import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';
import { setFileAtomic } from '@src/infra/setFileAtomic';

/**
 * .what = put a device record at one file of a slot, as a peer run would have left it
 * .why = a test stages a slot a peer owns (a record, or a redeem claim in flight); the dao lets no
 *        caller write a file by name, so the stage goes through this test door alone
 */
export const setAwsSsoDeviceSlotFile = (input: {
  slot: AwsSsoDeviceLoginSlot;
  at: 'record' | 'redeem';
  record: AwsSsoDeviceLogin;
}): { path: string } => {
  daoAwsSsoLoginInflight.findsertDir();
  const path = daoAwsSsoDeviceLogin.getOnePaths(input.slot)[input.at];
  setFileAtomic(
    { path, content: JSON.stringify(input.record) },
    { mode: 0o600 },
  );
  return { path };
};
