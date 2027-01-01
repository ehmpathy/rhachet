import { isNodeProxyEnvAble } from './isNodeProxyEnvAble';

const TEST_CASES = [
  {
    description: 'node 22.21.0, the first with proxyEnv',
    given: '22.21.0',
    expect: true,
  },
  {
    description: 'node 22.20.0, one minor short',
    given: '22.20.0',
    expect: false,
  },
  {
    description: 'node 22.0.0, the engines floor',
    given: '22.0.0',
    expect: false,
  },
  { description: 'node 24.1.0, a later major', given: '24.1.0', expect: true },
  {
    description: 'a version with the v prefix node prints',
    given: 'v22.21.1',
    expect: true,
  },
];

describe('isNodeProxyEnvAble', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(isNodeProxyEnvAble({ version: thisCase.given })).toEqual(
        thisCase.expect,
      );
    }),
  );
});
