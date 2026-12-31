import type { RoleTriggKind } from '@src/domain.objects/RoleTrigg';
import { asTriggOfSource } from '@src/domain.operations/mech/address/asTriggOfSource';

/**
 * .what = a trigg of `triggs:` → its path in the file, as `triggs.cron[cron://PT1H · rhx git.repo.bundle]`
 * .why = a trigg is named by what it is, never by its number in the list, which a peer above it shifts
 */
export const asPlaceOfMechTrigg = (input: {
  kind: RoleTriggKind;
  source: string | null;
  invoke: string | null;
}): string => {
  const { kind, source, invoke } = input;
  const trigg = source ? asTriggOfSource({ kind, source }).trigg : null;
  return `triggs.${kind}[${trigg?.address ?? source ?? 'no source'} · ${invoke ?? 'no invoke'}]`;
};
