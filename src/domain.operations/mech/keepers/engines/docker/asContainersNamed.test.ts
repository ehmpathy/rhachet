import { asContainersNamed } from './asContainersNamed';

const listBy = (filters: unknown): string =>
  `/v1.47/containers/json?all=1&filters=${encodeURIComponent(JSON.stringify(filters))}`;

const TEST_CASES = [
  {
    description: 'an inspect, by name',
    url: '/v1.47/containers/testdb-postgres/json',
    expect: { by: 'path', ref: 'testdb-postgres' },
  },
  {
    description: 'a start with no version, by exid',
    url: '/containers/ab12/start?t=3',
    expect: { by: 'path', ref: 'ab12' },
  },
  {
    description: 'a list by the name of a compose project',
    url: listBy({
      label: {
        'com.docker.compose.oneoff=False': true,
        'com.docker.compose.project=testdb': true,
      },
    }),
    expect: { by: 'answer' },
  },
  {
    description: 'a list by a name',
    url: listBy({ name: ['testdb'] }),
    expect: { by: 'answer' },
  },
  {
    description: 'a list by a key that every compose project has',
    url: listBy({
      label: ['com.docker.compose.project', 'com.docker.compose.oneoff=False'],
    }),
    expect: { by: 'none' },
  },
  {
    description: 'a list by what is down',
    url: listBy({ status: ['exited'] }),
    expect: { by: 'none' },
  },
  {
    description: 'a list of all',
    url: '/v1.47/containers/json',
    expect: { by: 'none' },
  },
  {
    description: 'a create, which has a name for one to come',
    url: '/v1.47/containers/create?name=testdb',
    expect: { by: 'none' },
  },
  {
    description: 'an image',
    url: '/v1.47/images/bash:3.2/json',
    expect: { by: 'none' },
  },
];

describe('asContainersNamed', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asContainersNamed({ url: thisCase.url })).toEqual(thisCase.expect);
    }),
  );
});
