import type { RoleTrigg } from '@src/domain.objects/RoleTrigg';
import { asTriggOfSource } from '@src/domain.operations/mech/address/asTriggOfSource';

/**
 * .what = triggs, and the addresses a repo forbids → those that stay, and those left out, each with why
 * .why = a ban reads as if no role declared a trigg there (F297). one place applies it, so a hook, a
 *   unit, and a budget never disagree on it
 *
 * .note = a ban is of one address, `cron://PT1H`, and says naught of `cron://PT3H`
 */
export const asTriggsAllowed = <
  TTrigg extends Pick<RoleTrigg, 'kind' | 'source'>,
>(input: {
  triggs: TTrigg[];
  bans: { source: string; reason: string }[];
}): { allowed: TTrigg[]; leftOut: { trigg: TTrigg; reason: string }[] } => {
  const banOf = (trigg: TTrigg) => {
    const address = asTriggOfSource(trigg).trigg?.address;
    return input.bans.find((ban) => ban.source === address);
  };
  return {
    allowed: input.triggs.filter((trigg) => !banOf(trigg)),
    leftOut: input.triggs.flatMap((trigg) => {
      const ban = banOf(trigg);
      return ban ? [{ trigg, reason: ban.reason }] : [];
    }),
  };
};
