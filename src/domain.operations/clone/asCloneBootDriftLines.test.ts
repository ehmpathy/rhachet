import { given, then, when } from 'test-fns';

import { asCloneBootDriftLines } from './asCloneBootDriftLines';

const COUNTS_NONE = { changed: 0, added: 0, removed: 0 };

/** the one cure every drift tree ends on */
const REBOOT_LINE_EXPECTED =
  '   └─ to load the current boot, reboot the clone: exit its session, then `rhx enroll` again';

describe('asCloneBootDriftLines', () => {
  given('[case1] a clone that booted on the current boot', () => {
    when('[t0] it is inspected', () => {
      const lines = asCloneBootDriftLines({
        for: 'inspect',
        reader: 'other',
        address: '@:reviewer',
        drift: {
          kind: 'current',
          booted: '0123456789abcdef',
          drift: null,
          lines: 0,
          counts: COUNTS_NONE,
          outside: false,
          capped: false,
        },
      });

      then('it says there is no drift, and names the boot it booted on', () => {
        expect(lines).toEqual([
          '😶 boot drift of @:reviewer',
          '   ├─ booted on = 0123456789abcdef',
          '   └─ it booted on the current boot, so it has no drift',
        ]);
      });

      then('the tree matches snapshot', () => {
        expect(lines).toMatchSnapshot();
      });
    });
  });

  given(
    '[case1b] a clone with no recorded boot (resumed, or enrolled before rhachet kept one)',
    () => {
      when('[t0] it is inspected', () => {
        const lines = asCloneBootDriftLines({
          for: 'inspect',
          reader: 'other',
          address: '@:back',
          drift: { kind: 'unrecorded' },
        });

        then(
          'it says why the drift is unknown, never current, and names the reboot',
          () => {
            expect(lines).toContain(
              '   ├─ rhachet has no copy of the boot this clone booted on: it was resumed, or enrolled before rhachet kept one',
            );
            expect(lines.join('\n')).not.toContain('current boot, so');
            expect(lines.at(-1)).toEqual(REBOOT_LINE_EXPECTED);
            expect(lines).toMatchSnapshot();
          },
        );
      });
    },
  );

  given('[case2] a boot that changed only outside the briefs', () => {
    const drift = {
      kind: 'drifted' as const,
      booted: '0123456789abcdef',
      drift: 'fedcba9876543210',
      lines: 212,
      counts: COUNTS_NONE,
      outside: true,
      capped: false,
    };

    when('[t0] the clone is nudged', () => {
      const lines = asCloneBootDriftLines({
        for: 'nudge',
        address: '@:reviewer',
        drift,
      });

      then(
        'it never reads as no drift, and says the drift file cannot carry the change',
        () => {
          expect(lines).toContain(
            '   ├─ no brief differs; the boot changed outside the briefs, and the drift file cannot carry that part',
          );
          expect(lines).toMatchSnapshot();
        },
      );

      then(
        'no `also` line: the outside change is the only change, said once',
        () => {
          expect(lines.join('\n')).not.toContain('also changed');
        },
      );

      then('the nudge offers no /compact: it names the reboot', () => {
        expect(lines.join('\n')).not.toContain('/compact');
        expect(lines.at(-1)).toEqual(REBOOT_LINE_EXPECTED);
      });
    });

    when('[t1] the clone is inspected', () => {
      const lines = asCloneBootDriftLines({
        for: 'inspect',
        reader: 'other',
        address: '@:reviewer',
        drift,
      });

      then('it names the outside change, its size, and the reboot', () => {
        expect(lines).toContain(
          '   ├─ the drift file is 212 lines, over the 200 line threshold',
        );
        expect(lines.join('\n')).not.toContain('also changed');
        expect(lines.join('\n')).not.toContain('/compact');
        expect(lines.at(-1)).toEqual(REBOOT_LINE_EXPECTED);
        expect(lines).toMatchSnapshot();
      });
    });
  });

  given('[case2b] a drift with no brief and no outside change', () => {
    when('[t0] the clone is inspected', () => {
      const lines = asCloneBootDriftLines({
        for: 'inspect',
        reader: 'other',
        address: '@:reviewer',
        drift: {
          kind: 'drifted',
          booted: '0123456789abcdef',
          drift: 'fedcba9876543210',
          lines: 4,
          counts: COUNTS_NONE,
          outside: false,
          capped: false,
        },
      });

      then('it names whitespace or order as the whole change', () => {
        expect(lines).toContain(
          '   ├─ no brief differs; only whitespace or order changed',
        );
        expect(lines.join('\n')).not.toContain('outside the briefs');
      });

      then(
        'it offers no /compact: with no brief differs, a compaction loads none',
        () => {
          expect(lines.join('\n')).not.toContain('/compact');
          expect(lines.join('\n')).not.toContain('loads the drift file');
          expect(lines.at(-1)).toEqual(REBOOT_LINE_EXPECTED);
        },
      );
    });
  });

  given(
    '[case3] a boot that changed inside a brief and outside the briefs',
    () => {
      const drift = {
        kind: 'drifted' as const,
        booted: '0123456789abcdef',
        drift: 'fedcba9876543210',
        lines: 230,
        counts: { changed: 1, added: 1, removed: 0 },
        outside: true,
        capped: false,
      };

      when('[t0] the clone is inspected', () => {
        const lines = asCloneBootDriftLines({
          for: 'inspect',
          reader: 'other',
          address: '@:reviewer',
          drift,
        });

        then('it names both the briefs and the outside change', () => {
          expect(lines).toContain(
            '   ├─ 2 briefs differ from the boot it booted on (1 changed, 1 added)',
          );
          expect(lines).toContain(
            '   ├─ the boot also changed outside the briefs; the drift file cannot carry that part',
          );
          expect(lines).toMatchSnapshot();
        });
      });

      when('[t1] the clone is nudged', () => {
        const lines = asCloneBootDriftLines({
          for: 'nudge',
          address: '@:reviewer',
          drift,
        });

        then('it names both, then the reboot last', () => {
          expect(lines).toContain(
            '   ├─ 2 briefs differ from the boot it booted on (1 changed, 1 added)',
          );
          expect(lines).toContain(
            '   ├─ the boot also changed outside the briefs; the drift file cannot carry that part',
          );
          expect(lines.at(-1)).toEqual(REBOOT_LINE_EXPECTED);
          expect(lines).toMatchSnapshot();
        });

        then(
          'it says what a compaction loads, and that the system prompt stays old',
          () => {
            expect(lines).toContain(
              '   ├─ at its next compaction the clone loads the drift file; its system prompt still has the old briefs',
            );
            expect(lines.join('\n')).not.toContain('you ');
          },
        );

        then(
          'it names a compaction to take it now, the concrete address first, `@self` scoped last',
          () => {
            expect(lines).toContain('   ├─ to take it now, compact it');
            const leaves = lines.filter((line) => line.startsWith('   │  '));
            expect(leaves).toEqual([
              '   │  ├─ `rhx clone say @:reviewer --what /compact`, from any shell',
              '   │  ├─ `/compact`, in its session',
              '   │  └─ `rhx clone say @self --what /compact`, from inside it',
            ]);
          },
        );
      });
    },
  );

  given(
    '[case3b] a drift whose briefs a compaction carries, under the cap',
    () => {
      const drift = {
        kind: 'drifted' as const,
        booted: '0123456789abcdef',
        drift: 'fedcba9876543210',
        lines: 252,
        counts: { changed: 0, added: 1, removed: 0 },
        outside: false,
        capped: false,
      };

      when('[t0] the clone inspects itself', () => {
        const lines = asCloneBootDriftLines({
          for: 'inspect',
          reader: 'self',
          address: '@:reviewer',
          drift,
        });

        then(
          'it names `@self` bare, as its own route, above the reboot',
          () => {
            expect(lines.at(-2)).toEqual(
              '   ├─ to take it now, this clone runs `rhx clone say @self --what /compact`',
            );
            expect(lines.at(-1)).toEqual(REBOOT_LINE_EXPECTED);
            expect(lines.join('\n')).not.toContain('from any shell');
          },
        );

        then('the tree matches snapshot', () => {
          expect(lines).toMatchSnapshot();
        });
      });

      when('[t1] another reader inspects it', () => {
        const lines = asCloneBootDriftLines({
          for: 'inspect',
          reader: 'other',
          address: '@:worker',
          drift,
        });

        then(
          'its first paste-able leaf names the inspected clone, never `@self`',
          () => {
            expect(lines).toContain(
              '   │  ├─ `rhx clone say @:worker --what /compact`, from any shell',
            );
            expect(lines.filter((line) => line.includes('@self'))).toEqual([
              '   │  └─ `rhx clone say @self --what /compact`, from inside it',
            ]);
          },
        );

        then('the tree matches snapshot', () => {
          expect(lines).toMatchSnapshot();
        });
      });

      when('[t2] the clone is nudged', () => {
        const lines = asCloneBootDriftLines({
          for: 'nudge',
          address: '@:reviewer',
          drift,
        });

        then(
          'its reader is another, so it names the concrete address first',
          () => {
            expect(lines).toContain('   ├─ to take it now, compact it');
            expect(lines).toContain(
              '   │  ├─ `rhx clone say @:reviewer --what /compact`, from any shell',
            );
            expect(lines.at(-1)).toEqual(REBOOT_LINE_EXPECTED);
          },
        );

        then('the tree matches snapshot', () => {
          expect(lines).toMatchSnapshot();
        });
      });
    },
  );

  given('[case3c] a drift past the carry cap', () => {
    const drift = {
      kind: 'drifted' as const,
      booted: '0123456789abcdef',
      drift: 'fedcba9876543210',
      lines: 12034,
      counts: { changed: 1000, added: 0, removed: 0 },
      outside: false,
      capped: true,
    };

    when('[t0] the clone is nudged', () => {
      const lines = asCloneBootDriftLines({
        for: 'nudge',
        address: '@:reviewer',
        drift,
      });

      then('it never offers /compact; the reboot is the one cure', () => {
        expect(lines.join('\n')).not.toContain('/compact');
        expect(lines).toContain(
          '   ├─ the drift is over the 2000 line cap, so the drift file has no brief and a compaction loads none of it',
        );
        expect(lines.at(-1)).toEqual(REBOOT_LINE_EXPECTED);
        expect(lines).toMatchSnapshot();
      });
    });

    when('[t1] the clone is inspected', () => {
      const lines = asCloneBootDriftLines({
        for: 'inspect',
        reader: 'other',
        address: '@:reviewer',
        drift,
      });

      then('it names the drift hash, the cap, and the reboot', () => {
        expect(lines).toContain('   ├─ drift = fedcba9876543210');
        expect(lines.at(-1)).toEqual(REBOOT_LINE_EXPECTED);
        expect(lines).toMatchSnapshot();
      });
    });
  });

  given('[case4] a drift of exactly the threshold', () => {
    when('[t0] the clone is inspected', () => {
      const lines = asCloneBootDriftLines({
        for: 'inspect',
        reader: 'other',
        address: '@:reviewer',
        drift: {
          kind: 'drifted',
          booted: '0123456789abcdef',
          drift: 'fedcba9876543210',
          lines: 200,
          counts: { changed: 1, added: 0, removed: 0 },
          outside: false,
          capped: false,
        },
      });

      then('it reads under the threshold, as the nudge decides it', () => {
        expect(lines).toContain(
          '   ├─ the drift file is 200 lines, under the 200 line threshold',
        );
      });
    });
  });
});
