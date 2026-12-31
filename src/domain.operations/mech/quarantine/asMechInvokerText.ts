import type { MechInvoker } from '@src/domain.objects/mech/MechInvocationRecord';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';

/**
 * .what = who did it, as a person reads it: a clone by its short serial, or a person
 */
export const asMechInvokerText = (input: { by: MechInvoker }): string =>
  input.by.clone === null
    ? 'a person'
    : asCloneAddressHuman({ slug: null, serial: input.by.clone });
