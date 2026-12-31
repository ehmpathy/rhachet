import type { MechBudgetValues } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechManifestBudget } from '@src/domain.objects/mech/MechManifestBudget';

/**
 * .what = a value per key → the groups an author writes, with no group that has naught in it
 * .why = a budget read from a file and the one its author typed in a build are then the same, key for key
 */
export const asMechManifestBudgetOfValues = (input: {
  values: MechBudgetValues;
  reason: string | null;
}): MechManifestBudget => {
  const { values, reason } = input;

  // each key that has a value, in its group
  const time = {
    ...(values['time.wall'] && { wall: values['time.wall'] }),
    ...(values['time.cpu'] && { cpu: values['time.cpu'] }),
  };
  const cpu = {
    ...(values['iron.cpu.rate'] && { rate: values['iron.cpu.rate'] }),
  };
  const ram = {
    ...(values['iron.ram.size'] && { size: values['iron.ram.size'] }),
  };
  const disk = {
    ...(values['iron.disk.size'] && { size: values['iron.disk.size'] }),
    ...(values['iron.disk.rate'] && { rate: values['iron.disk.rate'] }),
  };
  const proc = {
    ...(values['proc.width'] && { width: values['proc.width'] }),
    ...(values['proc.depth'] && { depth: values['proc.depth'] }),
  };

  // each group that has a key
  const iron = {
    ...(hasKeys(cpu) && { cpu }),
    ...(hasKeys(ram) && { ram }),
    ...(hasKeys(disk) && { disk }),
  };
  return {
    ...(hasKeys(time) && { time }),
    ...(hasKeys(iron) && { iron }),
    ...(hasKeys(proc) && { proc }),
    ...(reason !== null && { reason }),
  };
};

const hasKeys = (group: object): boolean => Object.keys(group).length > 0;
