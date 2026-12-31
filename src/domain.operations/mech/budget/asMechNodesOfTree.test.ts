import { asMechNodesOfTree } from './asMechNodesOfTree';

const TREE = '0a1b2c3d';
const plain = { ref: { repo: '.this', role: 'any' }, keepers: [] };
const withKeeper = {
  ref: { repo: 'surf-school', role: 'sea-guard' },
  keepers: ['skill://repo=surf-school/role=sea-guard/skill=use.testdb'],
};

describe('asMechNodesOfTree', () => {
  test('no keeper in any role: each node is a plain dir', () => {
    expect(asMechNodesOfTree({ tree: TREE, roles: [plain] })).toEqual({
      tree: 'rhachet/0a1b2c3d',
      roles: [{ ref: plain.ref, node: 'rhachet/0a1b2c3d/.this.any' }],
      boxes: [],
    });
  });

  test('a keeper in one role: that role, the tree, and its box are slices', () => {
    const nodes = asMechNodesOfTree({ tree: TREE, roles: [plain, withKeeper] });
    expect(nodes.tree).toEqual('rhachet.slice/rhachet-0a1b2c3d.slice');
    expect(nodes.roles[0]?.node).toEqual(`${nodes.tree}/.this.any`);
    expect(nodes.roles[1]?.node).toMatch(
      /^rhachet\.slice\/rhachet-0a1b2c3d\.slice\/rhachet-0a1b2c3d-[0-9a-f]{8}\.slice$/,
    );
  });

  test('systemd nests a slice by its dashes: the box is in its role, by name', () => {
    const nodes = asMechNodesOfTree({ tree: TREE, roles: [withKeeper] });
    const role = nodes.roles[0]?.node.split('/').at(-1) ?? '';
    const box = nodes.boxes[0]?.slice ?? '';
    const parentOf = (slice: string) =>
      slice.replace(/-[^-]+\.slice$/, '.slice');
    expect(parentOf(box)).toEqual(role);
    expect(parentOf(role)).toEqual('rhachet-0a1b2c3d.slice');
    expect(parentOf('rhachet-0a1b2c3d.slice')).toEqual('rhachet.slice');
  });
});
