import { given, then } from 'test-fns';

import { asPrepareRhachetFromLegacy } from './asPrepareRhachetFromLegacy';

describe('asPrepareRhachetFromLegacy', () => {
  const cases: Array<{
    description: string;
    given: { command: string };
    expect: string;
  }> = [
    {
      description: 'a role list and its hooks flag leave; the init stays bare',
      given: { command: 'rhachet init --hooks --roles mechanic xyz behaver' },
      expect: 'rhachet init',
    },
    {
      description: 'the build prefix keeps its place',
      given: {
        command: 'npm run build && rhachet init --hooks --roles behaver xyz',
      },
      expect: 'npm run build && rhachet init',
    },
    {
      description: 'the comma form leaves whole',
      given: { command: 'rhachet init --roles mechanic,behaver --keys' },
      expect: 'rhachet init',
    },
    {
      description: 'the inline form leaves whole',
      given: { command: 'rhachet init --roles=mechanic,behaver --hooks' },
      expect: 'rhachet init',
    },
    {
      description: 'a hooks flag with a brain run leaves with its run',
      given: { command: 'rhachet init --hooks claude --roles mechanic' },
      expect: 'rhachet init',
    },
    {
      description: 'a flag the record does not retire stays',
      given: { command: 'rhachet init --roles mechanic --mode upsert' },
      expect: 'rhachet init --mode upsert',
    },
    {
      description: 'a chained command after the init keeps its text verbatim',
      given: {
        command:
          'npm run build && rhachet init --hooks --roles mechanic &&  echo done',
      },
      expect: 'npm run build && rhachet init &&  echo done',
    },
    {
      description: 'a bare init returns verbatim',
      given: { command: 'npm run build && rhachet init' },
      expect: 'npm run build && rhachet init',
    },
    {
      description: 'a command with no rhachet init returns verbatim',
      given: { command: 'husky install --roles x' },
      expect: 'husky install --roles x',
    },
    {
      description: 'the rhx bin and a path to it are read as rhachet',
      given: { command: './node_modules/.bin/rhx init --roles mechanic' },
      expect: './node_modules/.bin/rhx init',
    },
  ];

  cases.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      then('the command matches', () => {
        expect(asPrepareRhachetFromLegacy(thisCase.given)).toEqual(
          thisCase.expect,
        );
      });
    }),
  );
});
