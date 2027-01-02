import { asContainerCreateInBox } from './asContainerCreateInBox';

const slice = 'rhachet-a-b-c.slice';

const TEST_CASES = [
  {
    description: 'one with no word of its host: it gets the slice',
    body: '{"Image":"bash:3.2"}',
    expect: { Image: 'bash:3.2', HostConfig: { CgroupParent: slice } },
  },
  {
    description:
      'one with an empty parent, as the cli sends: it gets the slice',
    body: '{"Image":"b","HostConfig":{"CgroupParent":"","Binds":["/a:/b"]}}',
    expect: {
      Image: 'b',
      HostConfig: { CgroupParent: slice, Binds: ['/a:/b'] },
    },
  },
  {
    description: 'one whose host config is null: it gets the slice',
    body: '{"HostConfig":null}',
    expect: { HostConfig: { CgroupParent: slice } },
  },
  {
    description: 'one with a parent of its own: it keeps that',
    body: '{"HostConfig":{"CgroupParent":"mine.slice"}}',
    expect: { HostConfig: { CgroupParent: 'mine.slice' } },
  },
];

describe('asContainerCreateInBox', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const body = asContainerCreateInBox({ body: thisCase.body, slice });
      expect(JSON.parse(body)).toEqual(thisCase.expect);
    }),
  );
  test('what is no such body goes on as it came', () => {
    for (const body of ['', 'not json', '[]', '{"HostConfig":7}'])
      expect(asContainerCreateInBox({ body, slice })).toEqual(body);
  });
});
