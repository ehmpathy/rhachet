import { ConstraintError } from 'helpful-errors';
import { parse, YAMLParseError } from 'yaml';

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { IntakeMarks } from './asIntakeTurnOfTranscriptRecord';

/**
 * .what = the yaml of one `intake.yml`, or a refusal that names the file and the line at fault
 * .why = a typo in a role's own file is the author's to fix, so it refuses as a ConstraintError;
 *   only a yaml syntax error is caught, and any other error rises as is
 */
const asYamlOfIntakeText = (input: { path: string; text: string }): unknown => {
  try {
    return parse(input.text);
  } catch (error) {
    if (!(error instanceof YAMLParseError)) throw error;
    return ConstraintError.throw(`${input.path} has invalid yaml`, {
      path: input.path,
      yaml: error.message.split('\n')[0],
      hint: "write `drop:` and `doubt:`, each a list of prefixes, e.g. `drop: ['📞 text from']`",
    });
  }
};

/**
 * .what = the marks one `intake.yml` declares, or a refusal that names the fix
 * .note = the file's shape: `drop:` and `doubt:`, each a list of text prefixes; either may be absent
 */
const asIntakeMarksOfYamlText = (input: {
  path: string;
  text: string;
}): IntakeMarks => {
  const parsed: unknown = asYamlOfIntakeText(input) ?? {};
  const asList = (key: 'drop' | 'doubt'): string[] => {
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
      return ConstraintError.throw(`${input.path} is no yaml object`, {
        path: input.path,
        hint: "write `drop:` and `doubt:`, each a list of prefixes, e.g. `drop: ['📞 text from']`",
      });
    const value: unknown = key in parsed ? Reflect.get(parsed, key) : [];
    const isList =
      Array.isArray(value) &&
      value.every((one) => typeof one === 'string' && one.length > 0);
    if (!isList)
      return ConstraintError.throw(
        `${input.path}: \`${key}\` must be a list of prefixes`,
        {
          path: input.path,
          [key]: value,
          hint: `write \`${key}: ['<the prefix the send writes>']\``,
        },
      );
    return value.filter((one): one is string => typeof one === 'string');
  };
  return { drop: asList('drop'), doubt: asList('doubt') };
};

/**
 * .what = the union of every role's intake marks in a repo
 * .why = a role knows the stamp its own sends carry (a crew send, a bulletin, a phone text); the
 *   intake knows transcripts, not roles, so each role declares its marks (#857 open question 1)
 *
 * .note = read from `.agent/repo=*\/role=*\/intake.yml`; a repo with none adds no mark beyond the
 *   harness's own (`INTAKE_MARKS_OF_HARNESS`)
 */
export const getAllIntakeMarksOfRepo = (input: {
  repoPath: string;
}): IntakeMarks => {
  const agentDir = join(input.repoPath, '.agent');
  if (!existsSync(agentDir)) return { drop: [], doubt: [] };
  const files = readdirSync(agentDir)
    .filter((repoDir) => repoDir.startsWith('repo='))
    .sort()
    .flatMap((repoDir) => {
      const repoPath = join(agentDir, repoDir);
      return readdirSync(repoPath)
        .filter((roleDir) => roleDir.startsWith('role='))
        .sort()
        .flatMap((roleDir) => {
          const path = join(repoPath, roleDir, 'intake.yml');
          return existsSync(path) ? [path] : [];
        });
    });
  const marks = files.flatMap((path) => [
    asIntakeMarksOfYamlText({ path, text: readFileSync(path, 'utf-8') }),
  ]);
  return {
    drop: [...new Set(marks.flatMap((one) => one.drop))],
    doubt: [...new Set(marks.flatMap((one) => one.doubt))],
  };
};
