import type { IsoTimeStamp } from 'iso-time';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import { asMechInvocationOutcomeOfWords } from '@src/domain.operations/mech/invocation/asMechInvocationOutcomeOfWords';
import { asMechInvocationToldText } from '@src/domain.operations/mech/invocation/asMechInvocationToldText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asMechCureAsk } from './asMechCureAsk';
import { asMechCureLines } from './asMechCureLines';
import { getAllMechCures } from './getAllMechCures';
import { isMechCureCall } from './isMechCureCall';

/**
 * .what = does the denial of guards that failed stand for this tool call? where it does, why each failed, and
 *   what still passes
 * .why = the dispatcher asks it once per event, and bash can read neither a role's files nor a marker (F198)
 *
 * .note = `went` is the gate's own word, `refused quarantined`, or `broke` for a guard that ended by itself with
 *   no verdict. a settler has told already of each that a budget cancelled
 */
export const getOneMechCureAnswer = async (
  input: {
    json: string;
    guards: { skill: string; went: string }[];
    trigg: string;
    clone: string | null;
    now: IsoTimeStamp;
  },
  context: { cli: ContextCli; runtime: string | null },
): Promise<{ denial: 'lifted' } | { denial: 'stands'; text: string }> => {
  const { trigg, clone } = input;
  const { gitroot } = context.cli;
  const cures = await getAllMechCures(
    {
      guards: Array.from(input.guards, ({ skill, went }) => ({
        skill,
        trigg,
        why: went === 'refused quarantined' ? 'quarantined' : 'broke',
      })),
      clone,
    },
    context,
  );
  const ask = asMechCureAsk({ json: input.json });
  if (ask && isMechCureCall({ ask, cures }, { gitroot }))
    return { denial: 'lifted' };

  const told = input.guards.flatMap(({ skill, went }) => {
    const outcome = asOutcomeUntold({ went });
    return outcome
      ? (asMechInvocationToldText(
          { skill, trigg, clone, outcome, now: input.now },
          { tree: gitroot, runtime: context.runtime },
        ) ?? [])
      : [];
  });
  const cured = asMechCureLines({ cures });
  const lines = [
    `🪝 ${cured.text}`,
    ...asTreeNodeLines({ nodes: cured.below, indent: '   ' }),
  ];
  return { denial: 'stands', text: `${told.join('')}${lines.join('\n')}\n` };
};

/** how it went, for one that no settler has a word on */
const asOutcomeUntold = (input: {
  went: string;
}): MechInvocationOutcome | null => {
  const { went } = input;
  if (went === 'broke') return null;
  const isCutByKey =
    went.startsWith('cancelled') && went !== 'cancelled interrupted';
  if (isCutByKey) return null;
  const read = asMechInvocationOutcomeOfWords({
    verdicts: went.startsWith('refused') ? [went] : ['began', went],
    exit: null,
  });
  return 'outcome' in read ? read.outcome : null;
};
