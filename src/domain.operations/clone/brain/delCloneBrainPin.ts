import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { delFileSync } from '@src/infra/filesystem/delFileSync';

import { getCloneBrainPinPath } from './getCloneBrainPinPath';

/**
 * .what = remove one clone's brain pin; a no-op when none is set
 * .why = `unpin` lifts the pin, and a failed `set --pin` rolls back the pin it wrote.
 *   both must converge on "no pin" from any start, so the delete is idempotent
 */
export const delCloneBrainPin = (input: { clone: CloneOndisk }): void =>
  delFileSync({ path: getCloneBrainPinPath({ clone: input.clone }) });
