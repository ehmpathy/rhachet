import { DomainEntity } from 'domain-objects';

/**
 * .what = type for a single role within the manifest with resolved paths
 * .why = enables type-safe role configuration that Role can satisfy
 *
 * .note = Role is a superset of this type; Role satisfies RoleManifest
 */
export interface RoleManifest {
  slug: string;
  readme: { uri: string };
  briefs: { dirs: { uri: string } | { uri: string }[] };
  skills: { dirs: { uri: string } | { uri: string }[] };
  inits?: {
    dirs?: { uri: string } | { uri: string }[];
    exec?: { cmd: string }[];
  };
  boot?: { uri: string };
  keyrack?: { uri: string };

  /**
   * .what = where the role's `mech.yml` is; the key is `mech` in `rhachet.repo.yml`
   * .note = `Role.mech` is the manifest itself, and a Role passes wherever this type is asked for,
   *   so a path can't go by that name here
   */
  mechFile?: { uri: string };
}
export class RoleManifest
  extends DomainEntity<RoleManifest>
  implements RoleManifest
{
  public static unique = ['slug'] as const;
}
