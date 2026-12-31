import { toMilliseconds } from 'iso-time';

import type { MechBoxLook } from '@src/domain.objects/mech/MechBoxLook';

/**
 * .what = how long a keeper's box was slowed by its cpu rate, between the looks at it
 * .why = a server may be slowed all night with no invocation at work, and only its box can say so
 *
 * .note = each node counts from its own start, so each is by itself: its last figure less its first
 */
export const asBoxSlowedMs = (input: { looks: MechBoxLook[] }): number => {
  const names = [...new Set(input.looks.flatMap(({ box }) => [box.node]))];
  return names.reduce((sum, node) => {
    const spans = input.looks.flatMap(({ box }) => {
      const span = box.slowed.byBudget['iron.cpu.rate'];
      return box.node === node && span !== undefined
        ? [toMilliseconds(span)]
        : [];
    });
    if (spans.length === 0) return sum;
    return sum + Math.max(...spans) - Math.min(...spans);
  }, 0);
};
