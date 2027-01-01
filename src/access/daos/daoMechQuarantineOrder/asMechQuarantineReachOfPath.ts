import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asUriOfPathSegment } from '@src/infra/filesystem/asUriOfPathSegment';

const MARKER =
  /^repo=([^/]+)\/role=([^/]+)\/(skill|shell)=([^/]+)\/trigg=([^/]+)\/clone=([^/]+)\.json$/;

/** what a plain command with no file of its own is known by */
const CALL = /^[0-9a-f]{8}$/;

/**
 * .what = the path of a marker, below its layout's root → whom it reaches; null where a part of it was cut
 * .why = one that a crash left half written still refuses, so its path has to say whom
 */
export const asMechQuarantineReachOfPath = (input: {
  path: string;
}): Omit<MechQuarantineReach, 'tree'> | null => {
  const [, repo, role, kind, own, trigg, clone] = MARKER.exec(input.path) ?? [];
  if (!repo || !role || !own || !trigg || !clone) return null;

  // each part, with `all` for every one, and null for one that can't be told
  const [repoRead, roleRead, ownRead, triggRead, cloneRead] = Array.from(
    [repo, role, own, trigg, clone],
    (segment) => (segment === 'all' ? 'all' : asUriOfPathSegment({ segment })),
  );
  if (!repoRead || !roleRead || !ownRead || !triggRead || !cloneRead)
    return null;

  // judged by the segment itself, since a clone may be named `all`, and has that name encoded
  const isOfEach = [repo, role, own].every((segment) => segment === 'all');
  return {
    skill: isOfEach
      ? null
      : asAddress({
          repo: repoRead,
          role: roleRead,
          own: ownRead,
          kind: kind === 'shell' ? 'shell' : 'skill',
        }),
    trigg: trigg === 'all' ? null : triggRead,
    clone: clone === 'all' ? null : cloneRead,
  };
};

const asAddress = (input: {
  repo: string;
  role: string;
  own: string;
  kind: 'skill' | 'shell';
}): string => {
  const role = `repo=${input.repo}/role=${input.role}`;
  if (input.kind === 'skill') return `skill://${role}/skill=${input.own}`;
  return `shell://${role}/${CALL.test(input.own) ? 'call' : 'file'}=${input.own}`;
};
