import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';
import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';

/**
 * .what = a cron or a sock as it is declared → the two hashes that a unit has of it
 * .why = a unit's text can't have a call in it whole, and all that is asked of it is whether it was edited since
 */
export const asMechTriggHashes = (input: {
  declared: Pick<MechTriggDeclared, 'kind' | 'source' | 'invoke' | 'filter'>;
}): Pick<MechTriggInstalled, 'call8' | 'filter8'> => {
  const { kind, source, invoke, filter } = input.declared;
  const asHash = (text: string): string => asFnv64Hex({ text }).slice(0, 8);
  return {
    call8: asHash(`${source}\n${invoke}`),
    filter8: kind === 'cron' ? null : asHash(filter ?? ''),
  };
};
