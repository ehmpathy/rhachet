import type { RoleTrigg } from '@src/domain.objects/RoleTrigg';
import { asTriggOfSource } from '@src/domain.operations/mech/address/asTriggOfSource';

/**
 * .what = entries, and the triggs a repo forbids → those that stay, and those left out, each with why
 * .why = a ban reads as if no role declared an entry there (F297). one place applies it, so a hook, a
 *   unit, and a budget never disagree on it
 *
 * .note = a ban is of one address, `cron://PT1H`, and says naught of `cron://PT3H`
 */
export const asTriggEntriesAllowed = <
  TEntry extends Pick<RoleTrigg, 'kind' | 'source'>,
>(input: {
  entries: TEntry[];
  bans: { source: string; reason: string }[];
}): { allowed: TEntry[]; leftOut: { entry: TEntry; reason: string }[] } => {
  const banOf = (entry: TEntry) => {
    const { trigg } = asTriggOfSource(entry);
    return input.bans.find((ban) => ban.source === trigg?.address);
  };
  return {
    allowed: input.entries.filter((entry) => !banOf(entry)),
    leftOut: input.entries.flatMap((entry) => {
      const ban = banOf(entry);
      return ban ? [{ entry, reason: ban.reason }] : [];
    }),
  };
};
