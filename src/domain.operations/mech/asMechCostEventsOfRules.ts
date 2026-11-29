import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';

import { asMechLedgerKey } from './asMechLedgerKey';
import { asMechLineOfHookDispatchRule } from './asMechLineOfHookDispatchRule';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

/**
 * .what = what one event pays for a payload of one tool: the rules it meets, and the processes
 *   it starts
 *
 * .note = `matcher` is one tool a manifest matcher names, or `*` for the rules that match all
 * .note = `rules` are the rules a payload of that tool meets: its own, and every `*` rule of the
 *   event; for `*`, the `*` rules alone
 * .note = `starts` counts the live rules that run a process: one subshell each; a deny rule and a
 *   benched rule start none
 */
export interface MechCostEvent {
  event: string;
  matcher: string;
  rules: number;
  live: number;
  quarantined: number;
  starts: number;
}

/**
 * .what = the tools a matcher names, split on `|`
 */
const asToolsOfMatcher = (input: { matcher: string }): string[] =>
  input.matcher.split('|').filter((tool) => tool.length > 0);

/**
 * .what = one line per event and tool, in the order the manifest names the events
 * .why = a seat pays per event: this names how many rules each tool call meets, how many the
 *   markers bench, and how many processes it forks (case=5 [t0])
 *
 * .note = a rule is benched where its mech line has a marker and is no safety line, as the
 *   dispatcher reads it; a rule with no mech line is always live
 */
export const asMechCostEventsOfRules = (input: {
  rules: HookDispatchRule[];
  mechFiles: MechFileOfRole[];
  keysQuarantined: Set<string>;
}): MechCostEvent[] => {
  // each rule, with whether it is benched and whether it starts a process
  const judged = input.rules.map((rule) => {
    const found = asMechLineOfHookDispatchRule({
      rule,
      mechFiles: input.mechFiles,
    });
    const isBenched =
      !!found &&
      !found.line.safety &&
      input.keysQuarantined.has(
        asMechLedgerKey({ author: rule.author, lineName: found.line.name }),
      );
    return { rule, isBenched, isDeny: !!found?.line.deny };
  });

  // per event, `*` first, then each tool a matcher names
  const events = [...new Set(input.rules.map((rule) => rule.event))];
  return events.flatMap((event) => {
    const ofEvent = judged.filter((one) => one.rule.event === event);
    const tools = [
      ...new Set(
        ofEvent.flatMap((one) =>
          asToolsOfMatcher({ matcher: one.rule.matcher }),
        ),
      ),
    ]
      .filter((tool) => tool !== '*')
      .sort();
    const hasStar = ofEvent.some((one) => one.rule.matcher === '*');
    return [...(hasStar ? ['*'] : []), ...tools].map((matcher) => {
      const met = ofEvent.filter(
        (one) =>
          one.rule.matcher === '*' ||
          asToolsOfMatcher({ matcher: one.rule.matcher }).includes(matcher),
      );
      const live = met.filter((one) => !one.isBenched);
      return {
        event,
        matcher,
        rules: met.length,
        live: live.length,
        quarantined: met.length - live.length,
        starts: live.filter((one) => !one.isDeny).length,
      };
    });
  });
};
