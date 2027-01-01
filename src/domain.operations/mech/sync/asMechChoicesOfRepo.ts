import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { asMechBudgetAmount } from '@src/domain.operations/mech/budget/asMechBudgetAmount';
import type { MechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { getOneMechLimitsFitted } from '@src/domain.operations/mech/budget/getOneMechLimitsFitted';
import { asMechFigureText } from '@src/domain.operations/mech/invocation/asMechFigureText';
import { asIsoDurationOfMs } from '@src/infra/time/asIsoDurationOfMs';

/**
 * .what = what a repo chose for itself, and what follows from that where no one may expect it
 */
export interface MechChoicesOfRepo {
  /** `reached`: `.agent/budget.mech.yml` has a budget for each skill here, those of packages too */
  packages: 'reached' | 'unreached';

  /** each cron or sock address it forbids, where that left any out */
  bans: { trigg: string; reason: string; invokes: string[] }[];

  /** each skill of the repo's own roles that no budget reaches */
  unbudgeted: { role: RoleLinkRef; skills: string[] }[];

  /** each `time.cpu` of the repo's own skills that no invocation can use up, by its wall and its cores */
  cpuPastReach: { skill: string; trigg: string; cpu: string; most: string }[];
}

/**
 * .what = all that the manifests say → the choices of this repo that an init tells of
 * .why = a ban, and a budget over all, each act on roles whose authors said naught of them. whoever wrote one
 *   sees here what it did
 *
 * .note = a repo with no budget at all is told of none: no limit is a choice too (F155, F405)
 * .note = a `time.cpu` past reach is told only where the skill or its trigg says it: a default is for many skills,
 *   and one with a short wall is no slip
 * .note = a hook that a ban left out is told by the hook sync, which knows each older declaration as well
 */
export const asMechChoicesOfRepo = (input: {
  mechs: Pick<MechsOfRepo, 'roles' | 'chosen' | 'bans'>;
}): MechChoicesOfRepo => {
  const { roles, chosen, bans } = input.mechs;
  const isLimited = (skill: string): boolean =>
    Object.values(
      getOneMechLimitsFitted({
        chosen,
        of: { skill, trigg: 'call', invoke: null, role: null },
      }) ?? {},
    ).some((limit) => limit !== null);
  const hasAnyLimit = chosen.some(({ limits }) =>
    Object.values(limits).some((limit) => limit !== null),
  );
  return {
    packages: chosen.some(({ mech, trigg }) => mech === '*' && trigg === '*')
      ? 'reached'
      : 'unreached',
    bans: bans.flatMap(({ source, reason, leftOut }) => {
      const invokes = leftOut.flatMap(({ kind, invoke }) =>
        kind === 'hook' ? [] : [invoke],
      );
      return invokes.length > 0 ? [{ trigg: source, reason, invokes }] : [];
    }),
    unbudgeted: roles.flatMap(({ ref, mechs }) => {
      if (!hasAnyLimit || ref.repo !== '.this') return [];
      const skills = mechs.skills.flatMap(({ slug }) =>
        isLimited(asSkillAddress({ ...ref, skill: slug })) ? [] : [slug],
      );
      return skills.length > 0 ? [{ role: ref, skills }] : [];
    }),
    cpuPastReach: chosen.flatMap(({ mech, trigg, limits }) => {
      const {
        'time.cpu': cpu,
        'time.wall': wall,
        'iron.cpu.rate': rate,
      } = limits;
      const isOwn = asMechOfAddress({ address: mech })?.repo === '.this';
      if (!isOwn || !cpu || !wall || !rate) return [];
      if (cpu.from !== 'skill' && cpu.from !== 'trigg') return [];
      const mostMs =
        asMechBudgetAmount({ value: wall.value }) *
        asMechBudgetAmount({ value: rate.value });
      return asMechBudgetAmount({ value: cpu.value }) > mostMs
        ? [
            {
              skill: mech,
              trigg,
              cpu: asMechFigureText({ figure: cpu.value }),
              most: asMechFigureText({
                figure: asIsoDurationOfMs({ ms: mostMs }),
              }),
            },
          ]
        : [];
    }),
  };
};
