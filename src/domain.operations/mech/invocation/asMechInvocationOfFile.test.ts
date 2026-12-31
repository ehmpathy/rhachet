import { given, then, when } from 'test-fns';

import { asMechBreachOfInvocation } from './asMechBreachOfInvocation';
import { asMechInvocationOfFile } from './asMechInvocationOfFile';
import { asMechSettleJobs } from './asMechSettleJobs';

const BIRTH =
  'invocation\ts\tskill://a\tcall\t-\t-\t-\t-\t5\t/n%09x\tyes\nbegan\n';

/** what a file with these lines, past its birth, says was broken */
const getBreach = (lines: string[], birth = BIRTH) => {
  const told = asMechInvocationOfFile({
    text: `${birth}${lines.join('\n')}\n`,
  });
  return told && asMechBreachOfInvocation({ told });
};

describe('asMechInvocationOfFile', () => {
  given('[case1] the text that the gate reads back in `life.rs`', () => {
    when('[t0] it is read here', () => {
      then('both say the same', () => {
        const told = asMechInvocationOfFile({
          text: `v\t1\ninvocation\ts\tskill://a\tcall\t-\t-\t-\t-\t5\t/n%09x\tyes\nvalue\ttime.wall\t1000\tskill\nplace\trepo\t-\nplace\tskill\t2\nmoon\tfull\nvalue\ttime.wall\t-\t-\nverdict\tended\t-\nfigure\tfreed.ram\t9\nfigure\tfreed.ram\t0\nover\nsettle\t1\nsett`,
        });
        expect(told).toMatchObject({
          slug: 's',
          skill: 'skill://a',
          trigg: 'call',
          strikes: 'yes',
          verdict: { how: 'ended', cause: null },
          figures: { 'freed.ram': 9 },
          limits: {},
          places: [
            { whose: 'repo', n: null },
            { whose: 'skill', n: 2 },
          ],
          stage: 'over',
          settles: 1,
          reach: 'reached',
        });
      });
    });
  });

  given('[case2] a file that says no name', () => {
    when('[t0] it is read', () => {
      then('it is no invocation', () => {
        for (const text of ['', 'v\t1\n', 'invocation\ts'])
          expect(asMechInvocationOfFile({ text })).toEqual(null);
      });
    });
  });

  given('[case3] each stage', () => {
    when('[t0] its file has that much', () => {
      then('it says how far along it is', () => {
        const [born = ''] = BIRTH.split('\n');
        for (const [lines, stage] of [
          [[born], 'unbegun'],
          [[born, 'began'], 'at-work'],
          [[born, 'began', 'verdict\tcancelled\ttime.wall'], 'on-way-out'],
          [[born, 'refused\tskill-full'], 'on-way-out'],
          [[born, 'began', 'verdict\tended\t-', 'over'], 'over'],
        ] as const)
          expect(
            asMechInvocationOfFile({ text: `${lines.join('\n')}\n` })?.stage,
          ).toEqual(stage);
      });
    });
  });

  given('[case4] a process that was left', () => {
    when('[t0] its command has a tab and a percent in it', () => {
      then('it is read back byte for byte', () => {
        expect(
          asMechInvocationOfFile({
            text: `${BIRTH}proc\t42\t900\ta%09b 5%25 %41\tport 80\tunix /x\n`,
          })?.procs,
        ).toEqual([
          {
            pid: 42,
            command: 'a\tb 5% %41',
            listens: ['port 80', 'unix /x'],
          },
        ]);
      });
    });
  });

  given('[case7] keys that did not bind it', () => {
    when('[t0] one is of its invoker’s fence, and one of the box', () => {
      then('each says why', () => {
        expect(
          asMechInvocationOfFile({
            text: `${BIRTH}unkept\tiron.ram.size\nunkept\tiron.disk.size\tfence\nunkept\tmoon.phase\n`,
          })?.unkept,
        ).toEqual([
          { key: 'iron.ram.size', by: 'box' },
          { key: 'iron.disk.size', by: 'fence' },
        ]);
      });
    });
  });

  given('[case6] a wall, by whoever gave it', () => {
    when('[t0] its line is there before it began, or only since', () => {
      then('its budget’s own is told from an init’s', () => {
        const WALL = 'value\ttime.wall\t1000\tskill\n';
        const [born = '', began = ''] = BIRTH.split('\n');
        for (const [text, wallAtStart] of [
          [`${born}\n${WALL}${began}\n`, 'given'],
          [`${BIRTH}${WALL}`, 'lacked'],
          [BIRTH, 'lacked'],
        ])
          expect(
            asMechInvocationOfFile({ text: text ?? '' })?.wallAtStart,
          ).toEqual(wallAtStart);
      });
    });
  });

  given('[case5] a keeper', () => {
    when('[t0] it left a process with no box around it', () => {
      then('that is told apart from one that was left by mistake', () => {
        expect(
          asMechInvocationOfFile({
            text: `${BIRTH}keeps\noutside\t42\tpostgres -D\nverdict\tended\t-\n`,
          }),
        ).toMatchObject({
          outside: [{ pid: 42, brief: 'postgres -D' }],
          left: [],
          box: 'as-it-was',
        });
      });
    });
    when('[t1] its box was shut with it in there', () => {
      then('it says so', () => {
        expect(
          asMechInvocationOfFile({
            text: `${BIRTH}keeps\nshut\tbox\nverdict\tcancelled\tinterrupted\n`,
          }),
        ).toMatchObject({ box: 'shut', outside: [] });
      });
    });
  });
});

describe('asMechBreachOfInvocation', () => {
  const RAM = 'value\tiron.ram.size\t1048576\tskill';
  const CPU = 'value\ttime.cpu\t1000\trole.per.default';
  given('[case1] a key that it broke', () => {
    when('[t0] its own figure is there', () => {
      then('it is told with its limit, and whose that is', () => {
        expect(
          getBreach([
            RAM,
            'verdict\tcancelled\tiron.ram.size',
            'figure\tbroke.iron.ram.size\t1052672',
          ]),
        ).toEqual({
          breach: {
            kind: 'invocation',
            key: 'iron.ram.size',
            used: 'B 1052672',
            limit: { value: 'MiB 1', from: 'skill' },
          },
          also: [],
        });
      });
    });
    when('[t1] this kernel gave no figure', () => {
      then('it was at its limit at the least', () => {
        expect(
          getBreach([CPU, 'verdict\tcancelled\ttime.cpu'])?.breach,
        ).toMatchObject({ key: 'time.cpu', used: 'PT1S' });
      });
    });
    when('[t2] a peer key broke in the same moment', () => {
      then('one breach names both, each with its own limit', () => {
        expect(
          getBreach([
            RAM,
            CPU,
            'verdict\tcancelled\ttime.cpu',
            'figure\tbroke.time.cpu\t1100',
            'figure\tbroke.iron.ram.size\t1052672',
          ]),
        ).toMatchObject({
          breach: { key: 'time.cpu', used: 'PT1.1S' },
          also: [{ key: 'iron.ram.size', limit: { value: 'MiB 1' } }],
        });
      });
    });
  });

  given('[case2] its own full width', () => {
    const lines = ['value\tproc.width\t2\tskill', 'refused\tskill-full'];
    when('[t0] it was a call, or a hook', () => {
      then('it is a breach of the call alone', () => {
        expect(getBreach(lines)?.breach).toMatchObject({
          key: 'proc.width',
          limit: { value: 'TASK 2' },
        });
        expect(
          getBreach(lines, BIRTH.replace('call', 'hook://brain.onStop')),
        ).toEqual(null);
      });
    });
  });

  given('[case3] an end with no breach of its own', () => {
    when('[t0] each is judged', () => {
      then('it broke naught', () => {
        for (const end of [
          'verdict\tended\t-',
          'verdict\ttimedout\t-',
          'verdict\tlost\t-',
          'verdict\tcancelled\trole-spent',
          'verdict\tcancelled\tinterrupted',
          'refused\trole-full',
          'refused\tquarantined',
        ])
          expect(getBreach([RAM, end])).toEqual(null);
      });
    });
  });

  given('[case4] a process that was left', () => {
    const lines = ['left\tsleep 30', 'verdict\tended\t-'];
    when('[t0] a budget reaches it, or none does', () => {
      then('it is a breach only where one does', () => {
        expect(getBreach(lines)).toEqual({
          breach: { kind: 'orphan' },
          also: [],
        });
        expect(getBreach(['unreached', ...lines])).toEqual(null);
      });
    });
  });
});

describe('asMechSettleJobs', () => {
  given('[case1] the jobs of one gate', () => {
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
          unknown: ['moon\tfull', 'invocation\t../../etc', 'kills'],
        });
      });
    });
  });
});
