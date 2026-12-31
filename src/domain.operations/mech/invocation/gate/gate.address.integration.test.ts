import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate, HELLO } from '@src/.test/infra/genSampleMechGate';
import { asMechDir } from '@src/domain.operations/mech/address/asMechDir';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asTriggOfAddress } from '@src/domain.operations/mech/address/asTriggOfAddress';
import { asMechCachePath } from '@src/domain.operations/mech/budget/asMechCachePath';
import { asMechNodesOfTree } from '@src/domain.operations/mech/budget/asMechNodesOfTree';
import { asMechTreeHash } from '@src/domain.operations/mech/budget/asMechTreeHash';
import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';
import { asTsvLine } from '@src/infra/tsv/asTsvLine';

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = the one case list of the texts that both we and the gate write or read: a kind, a text, and what
 *   comes of it, `-` for one that is refused
 *
 * .note = its fields are written as `asTsvLine` writes any, which the gate reads by `tsv_field`
 */
const TEST_CASES = readFileSync(
  join(process.cwd(), 'src/.test/assets/mech/textsShared.tsv'),
  'utf8',
)
  .split('\n')
  .filter((line) => line.length > 0)
  .flatMap((line) => {
    const [kind = '', text = '', out = ''] = Array.from(
      line.split('\t'),
      (field) =>
        field.replace(
          /\\(.)/g,
          (_, letter: string) =>
            ({ t: '\t', n: '\n', r: '\r' })[letter] ?? letter,
        ),
    );
    return [{ kind, text, out: out === '-' ? null : out }];
  });
const casesOf = (kind: string): { text: string; out: string | null }[] =>
  TEST_CASES.filter((one) => one.kind === kind);

/** a flag that fits one kind of trigg and not each other, so which are read says which kind it is */
const FLAGS = {
  none: [],
  trigg8: ['--trigg8', '5c1f09aa'],
  strikes: ['--strikes', 'no'],
  plain: ['--plain'],
};
const FITS: Record<string, string[]> = {
  call: ['none'],
  cron: ['none', 'trigg8'],
  sock: ['none', 'trigg8', 'strikes'],
  hook: ['none', 'plain'],
};

describe('mech.gate, each text that it shares with typescript', () => {
  const gate = useBeforeAll(() =>
    genSampleMechGate({ slug: 'gate-address', files: {} }),
  );
  afterAll(() => gate.teardown());

  given('[case1] the case list', () => {
    when('[t0] typescript reads it', () => {
      then('there are some of each kind', () => {
        for (const kind of ['hash8', 'dir', 'trigg', 'field'])
          expect([kind, casesOf(kind).length > 2]).toEqual([kind, true]);
      });
      for (const { text, out } of casesOf('hash8'))
        then(`${text} is ${out} for short`, () => {
          expect(asFnv64Hex({ text }).slice(0, 8)).toEqual(out);
        });
    });
  });

  given("[case2] a skill's address, or a plain command's", () => {
    when('[t0] the gate starts one by it', () => {
      for (const { text, out } of casesOf('dir'))
        then(`${text} → ${out}, as we have it`, async () => {
          const mech = asMechOfAddress({ address: text });
          expect(mech && asMechDir({ mech })).toEqual(out);
          const said = await gate.invoke({
            skill: text,
            does: 'echo "$RHACHET_MECH_DIR"',
          });
          expect([said.verdicts[0], said.stdout]).toEqual(
            out === null
              ? ['unable flags', '']
              : ['began', `${join(gate.repo.gitroot, out)}\n`],
          );
        });
    });
  });

  given("[case3] a trigg's address", () => {
    when('[t0] the gate is asked with a flag of each kind', () => {
      for (const { text, out } of casesOf('trigg'))
        then(`${text} is of the kind ${out}, as we have it`, async () => {
          expect(
            asTriggOfAddress({ address: text }).trigg?.kind ?? null,
          ).toEqual(out);
          const read: string[] = [];
          for (const [name, flags] of Object.entries(FLAGS)) {
            const { verdicts } = await gate.invoke({
              trigg: text,
              flags,
              does: 'exit 0',
            });
            if (verdicts[0] !== 'unable flags') read.push(name);
          }
          expect(read).toEqual(FITS[out ?? ''] ?? []);
        });
    });
  });

  given('[case4] a call with a tab, a line break, or a percent in it', () => {
    when("[t0] it is in the flat file, and in its invocation's own", () => {
      for (const { text, out } of casesOf('field'))
        then(
          `${JSON.stringify(text)} is read, and written, whole`,
          async () => {
            // ahead of each other line, one that fits this call alone
            await gate.compile();
            const path = asMechCachePath({
              gitroot: gate.repo.gitroot,
              of: 'budgets',
            });
            const flat = readFileSync(path, 'utf8');
            const [, keys = ''] = /^key\t(.*)$/m.exec(flat) ?? [];
            const limits = Array.from(keys.split('\t'), (key) =>
              key === 'time.wall' ? '54321:skill' : '-',
            );
            const line = asTsvLine({
              fields: ['per', HELLO, 'call', text, '*', ...limits],
            });
            writeFileSync(
              path,
              flat.replace(/^(key\t.*)$/m, (one) => `${one}\n${line}`),
            );
            const { stdout } = await gate.invoke({
              invoke: text,
              does: 'cat "$XDG_RUNTIME_DIR"/rhachet/*/invocations/*',
            });
            const lines = stdout.split('\n');
            expect(lines).toContain('value\ttime.wall\t54321\tskill');
            const [, , , , field = ''] =
              lines
                .find((one) => one.startsWith('invocation\t'))
                ?.split('\t') ?? [];
            expect(field).toEqual(out);
            expect(decodeURIComponent(field)).toEqual(text);
          },
        );
    });
  });

  given('[case5] where an invocation is', () => {
    when('[t0] one tells of itself', () => {
      then("its dir and its node are where we'd look", async () => {
        const { stdout } = await gate.invoke({
          does: 'echo "$XDG_RUNTIME_DIR"/rhachet/*/invocations/*; cat "$XDG_RUNTIME_DIR"/rhachet/*/invocations/*',
        });
        const [file = '', ...lines] = stdout.split('\n');
        const tree = asMechTreeHash({ path: gate.repo.gitroot });
        const node =
          lines.find((one) => one.startsWith('invocation\t'))?.split('\t')[9] ??
          '';
        const [slug = ''] = file.split('/').slice(-1);
        expect(file).toContain(`/rhachet/${tree}/invocations/${slug}`);
        const { roles } = asMechNodesOfTree({
          tree,
          roles: [{ ref: { repo: '.this', role: 'any' }, keepers: [] }],
        });
        expect(node).toContain(`.service/${roles[0]?.node}/`);
        expect(node.split('/')).toContain(slug);
      });
    });
  });
});
