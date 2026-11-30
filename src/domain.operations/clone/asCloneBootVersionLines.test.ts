import { given, then, when } from 'test-fns';

import { asCloneBootVersionLines } from './asCloneBootVersionLines';

const TEST_CASES = [
  {
    description: 'a clone on the current boot',
    given: { address: '@:reviewer', booted: 'aaaa', current: 'aaaa' },
    expect: { last: '   └─ it booted on the current boot' },
  },
  {
    description: 'a clone whose boot moved on',
    given: { address: '@:reviewer', booted: 'aaaa', current: 'bbbb' },
    expect: {
      last: '   └─ the boot has changed since it booted; see what changed with `rhx clone boot drift --of @:reviewer`',
    },
  },
  {
    description: 'a clone with no recorded boot',
    given: { address: '@:back', booted: null, current: 'bbbb' },
    expect: {
      last: '   └─ to load the current boot, reboot the clone: exit its session, then `rhx enroll` again',
    },
  },
];

describe('asCloneBootVersionLines', () => {
  given('[case1] each version of a clone boot', () => {
    when('[t0] it is rendered', () => {
      TEST_CASES.forEach((thisCase) =>
        then(thisCase.description, () => {
          const lines = asCloneBootVersionLines(thisCase.given);
          expect(lines[0]).toEqual(
            `😶 boot version of ${thisCase.given.address}`,
          );
          expect(lines.at(-1)).toEqual(thisCase.expect.last);
          expect(lines).toMatchSnapshot();
        }),
      );
    });
  });
});
