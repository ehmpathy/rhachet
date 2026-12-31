import {
  type IsoDuration,
  toMilliseconds,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import type { MechBoxLook } from '@src/domain.objects/mech/MechBoxLook';
import { asIsoDurationOfMs } from '@src/infra/time/asIsoDurationOfMs';

/**
 * .what = how much cpu a keeper's box burned between the looks at it, in all, and its highest mean
 * .why = a server lives on after the invocation that began it, so its cpu is on no invocation (F330)
 *
 * .note = one mean per node, from the first look at it to the last. looks less than a minute apart in all
 *   have none: the kernel hands a rate out in parts of a tenth of a second, so `CORE 1` may read 4
 * .note = what a box burned after its last look before a reboot is known to no one
 */
export const asBoxCpuRise = (input: {
  looks: MechBoxLook[];
}): { cpu: IsoDuration; cores: number | null } => {
  const names = [...new Set(input.looks.flatMap(({ box }) => [box.node]))];
  const rises = names.flatMap((node) => {
    const points = input.looks
      .flatMap(({ observedAt, box }) =>
        box.node === node && box.time.cpu !== null
          ? [
              {
                at: toMillisecondsSinceEpoch(observedAt),
                cpu: toMilliseconds(box.time.cpu),
              },
            ]
          : [],
      )
      .sort((a, b) => a.at - b.at || a.cpu - b.cpu);
    const [first] = points;
    const last = points.at(-1);
    if (!first || !last) return [];

    // a box's clock that was set back puts a later look first. a server never burned less than naught
    const cpu = Math.max(0, last.cpu - first.cpu);
    return [{ span: last.at - first.at, cpu }];
  });
  const rates = rises.flatMap(({ span, cpu }) =>
    span >= SPAN_LEAST_MS ? [cpu / span] : [],
  );
  return {
    cpu: asIsoDurationOfMs({
      ms: rises.reduce((sum, one) => sum + one.cpu, 0),
    }),
    cores: rates.length > 0 ? Math.max(...rates) : null,
  };
};

const SPAN_LEAST_MS = toMilliseconds('PT1M');
