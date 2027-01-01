import { given, then, when } from 'test-fns';

import { asMechLineText } from '@src/domain.operations/mech/text/asMechLineText';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asMechSettleJobs, type MechSettleJob } from './asMechSettleJobs';

/** what the gate writes, what the dispatcher writes, and what no one does */
const CASES = readFileSync(
  join(__dirname, '../../../.test/assets/mech/settleJobs.tsv'),
  'utf8',
)
  .split('\n')
  .filter((line) => line !== '' && !line.startsWith('# '))
  .flatMap((line) => {
    const [by = '', name = '', said = '', reads = ''] = line.split('\t');
    return [{ by, name, line: said.replace(/<tab>/g, '\t'), reads }];
  });

/** the line that a job was read from: each fact of it that the line has */
const asLine = (job: MechSettleJob): string => {
  if (job.kind === 'invocation')
    return asMechLineText({ fields: [job.kind, job.slug] });
  if (job.kind === 'ledger') return asMechLineText({ fields: [job.kind] });
  if (job.kind === 'kills')
    return asMechLineText({ fields: [job.kind, job.skill] });
  if (job.kind === 'awake')
    return asMechLineText({ fields: [job.kind, ...job.widths] });
  const { role, address, invoke } = job.trigg;
  const exit = 'exit' in job.outcome ? job.outcome.exit : job.outcome.how;
  const wall = Number(/^PT([\d.]+)S$/.exec(`${job.wall}`)?.[1]) * 1000;
  return asMechLineText({
    fields: [
      job.kind,
      job.skill,
      address,
      invoke,
      `${role?.repo}/${role?.role}`,
      job.clone ?? '',
      job.cause,
      `${exit}`,
      `${wall}`,
    ],
  });
};

describe('asMechSettleJobs', () => {
  given('[case1] each line on the list', () => {
    CASES.forEach(({ by, name, line, reads }, index) =>
      when(`[t${index}] ${by}: ${name}`, () => {
        then(`it is ${reads}`, () => {
          const { jobs, unread, unknown } = asMechSettleJobs({
            text: `${line}\n`,
          });
          if (reads === 'unknown')
            return expect({ jobs, unread, unknown }).toEqual({
              jobs: [],
              unread: [],
              unknown: [line],
            });
          if (reads === 'unread')
            return expect({ jobs, unread, unknown }).toEqual({
              jobs: [],
              unread: [{ kind: line.split('\t')[0], line }],
              unknown: [],
            });
          expect({ unread, unknown }).toEqual({ unread: [], unknown: [] });
          expect(jobs).toMatchObject([{ kind: reads }]);

          // all that was written is there, each in its own place
          expect(jobs.flatMap((job) => [asLine(job)])).toEqual([`${line}\n`]);
        });
      }),
    );
  });

  given('[case2] the jobs of one gate', () => {
    when('[t0] a newer word is among them, or a name of no invocation', () => {
      then('each of ours is a job, and the rest is told of', () => {
        expect(
          asMechSettleJobs({
            text: 'invocation\t0a1b2c3d-123-42\nmoon\tfull\ninvocation\t../../etc\nledger\nkills\tskill://repo=a/role=b/skill=c\nkills\n\n',
          }),
        ).toEqual({
          jobs: [
            { kind: 'invocation', slug: '0a1b2c3d-123-42' },
            { kind: 'ledger' },
            { kind: 'kills', skill: 'skill://repo=a/role=b/skill=c' },
          ],
          unread: [
            { kind: 'invocation', line: 'invocation\t../../etc' },
            { kind: 'kills', line: 'kills' },
          ],
          unknown: ['moon\tfull'],
        });
      });
    });
  });
});
