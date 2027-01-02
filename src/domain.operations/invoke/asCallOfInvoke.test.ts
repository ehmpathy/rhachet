import {
  CALLS_READ,
  CALLS_REFUSED,
} from '@src/.test/assets/mech/callsOfInvoke';

import { asCallOfInvoke } from './asCallOfInvoke';

describe('asCallOfInvoke', () => {
  describe('a call of a skill', () => {
    for (const thisCase of CALLS_READ)
      test(thisCase.description, () => {
        expect(asCallOfInvoke({ invoke: thisCase.invoke })).toEqual({
          call: thisCase.expect,
          lack: null,
        });
      });
  });

  describe('no one call of a skill', () => {
    for (const thisCase of CALLS_REFUSED)
      test(thisCase.description, () => {
        const { call, lack } = asCallOfInvoke({ invoke: thisCase.invoke });
        expect(call).toEqual(null);
        expect(lack).toContain(thisCase.lack);
      });
  });
});
