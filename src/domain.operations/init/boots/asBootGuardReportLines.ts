import { asBudgetTokensText } from './asBudgetTokensText';
import { BUDGET_TOKENS_DEFAULT } from './findsertBudgetIntoBootYml';

/**
 * .what = the lines that tell of one boot budget this run created
 * .why = a budget above the default is what the boot weighs now, so its line says it can go down
 */
export const asBootGuardReportLines = (input: {
  created: { role: string; tokens: number };
}): string[] => {
  const { role, tokens } = input.created;
  const why =
    tokens > BUDGET_TOKENS_DEFAULT
      ? ', what it weighs now. lower it as you trim'
      : '';
  return [
    `🧢 .agent/repo=.this/role=${role}`,
    `   └─ + boot.yml  budget.tokens = ${asBudgetTokensText({ tokens })}${why}`,
  ];
};
