import type {
  MechSockEventAtTrigg,
  MechSockEventRecord,
} from '@src/domain.objects/mech/MechSockEventRecord';

/**
 * .what = an event → what each of its triggs has made of it, by the skill of each, and one with no skill last
 * .why = a trigg's id is random, and javascript lists an object's keys that are all digits ahead of the rest. so by
 *   the object alone, about one trigg in 50 would be listed ahead of its turn
 */
export const getAllMechSockEventAtTriggs = (input: {
  event: Pick<MechSockEventRecord, 'triggs'>;

  /** the skill that a trigg runs; null where no one knows it any more */
  skillOf: (one: { trigg8: string; at: MechSockEventAtTrigg }) => string | null;
}): { trigg8: string; at: MechSockEventAtTrigg; skill: string | null }[] =>
  Object.entries(input.event.triggs)
    .flatMap(([trigg8, at]) => [
      { trigg8, at, skill: input.skillOf({ trigg8, at }) },
    ])
    .sort((a, b) => {
      if (a.skill === b.skill) return 0;
      if (a.skill === null) return 1;
      if (b.skill === null) return -1;
      return a.skill < b.skill ? -1 : 1;
    });
