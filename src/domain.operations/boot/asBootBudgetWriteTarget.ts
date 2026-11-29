/**
 * .what = the `.this` role boot a path can move, or null where the path moves no boot
 * .why = the one test of whether a write is the write-time budget check's business: a role's boot.yml,
 *        its readme, a brief, or a skills file. any other path exits before a count
 *
 * .note = a brief is a `.md` or `.md.min` under `briefs/`; another file there never boots
 */
export const asBootBudgetWriteTarget = (input: {
  path: string;
}): {
  treeTop: string;
  roleDir: string;
  role: string;
  specRel: string;
  kind: 'spec' | 'readme' | 'brief' | 'skill';
} | null => {
  const found =
    /^(.*)\/(\.agent\/repo=\.this\/role=([^/]+))\/(boot\.yml|readme\.md|briefs\/.+|skills\/.+)$/.exec(
      input.path,
    );
  if (!found) return null;
  // each group is set on a match; the regex has no optional group
  const [, treeTop = '', roleRel = '', role = '', rel = ''] = found;
  const kind = asBootBudgetWriteKind({ rel });
  if (kind === null) return null;
  return {
    treeTop,
    roleDir: `${treeTop}/${roleRel}`,
    role,
    specRel: `${roleRel}/boot.yml`,
    kind,
  };
};

/**
 * .what = which part of a role's boot a role-relative path is, or null where it boots naught
 */
const asBootBudgetWriteKind = (input: {
  rel: string;
}): 'spec' | 'readme' | 'brief' | 'skill' | null => {
  if (input.rel === 'boot.yml') return 'spec';
  if (input.rel === 'readme.md') return 'readme';
  if (input.rel.startsWith('skills/')) return 'skill';
  if (input.rel.endsWith('.md') || input.rel.endsWith('.md.min'))
    return 'brief';
  return null;
};
