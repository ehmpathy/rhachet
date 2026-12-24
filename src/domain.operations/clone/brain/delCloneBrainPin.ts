import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { rmSync } from 'node:fs';
import { getCloneBrainPinPath } from './getCloneBrainPinPath';

/**
 * .what = remove one clone's brain pin; a no-op when none is held
 * .why = `unpin` lifts the pin, and a failed `set --pin` rolls back the pin it wrote.
 *   both must converge on "no pin" from any start, so the delete is idempotent
 */
export const delCloneBrainPin = (input: { clone: CloneOndisk }): void =>
  rmSync(getCloneBrainPinPath({ clone: input.clone }), { force: true });
