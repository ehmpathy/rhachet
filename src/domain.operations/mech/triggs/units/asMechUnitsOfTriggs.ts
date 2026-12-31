import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';
import type { MechUnit } from '@src/domain.objects/mech/MechUnit';
import { genLookupMade } from '@src/utils/genLookupMade';

/**
 * .what = the triggs that are to be installed → the units they need: one for each cron, one for each address of socks
 * .why = whoever writes them, and whoever asks what a unit is for, mean the same split (F177)
 */
export const asMechUnitsOfTriggs = (input: {
  triggs: MechTriggInstalled[];
}): MechUnit[] => {
  const units = genLookupMade<string[], { triggs: MechTriggInstalled[] }>({
    make: () => ({ triggs: [] }),
  });
  for (const one of input.triggs)
    units
      .get([one.trigg, one.kind === 'cron' ? one.trigg8 : ''])
      .triggs.push(one);
  return units.all().flatMap(({ triggs }) => {
    const [first] = triggs;
    return first ? [{ kind: first.kind, trigg: first.trigg, triggs }] : [];
  });
};
