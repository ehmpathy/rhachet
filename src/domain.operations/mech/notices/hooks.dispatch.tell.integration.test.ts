import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleHookDispatch } from '@src/.test/infra/genSampleHookDispatch';
import { getHookDispatcherPath } from '@src/.test/infra/getHookDispatcherText';

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .mock = `mech notices` and `mech words`
 * .why = what they find is proven beside them. here it is what the dispatcher does with their answer, and with none
 * .real = `execMechNotices.integration.test.ts`, `asStopWordsJoined.test.ts`
 */
const AID = `
[[ "$2" == notices || "$2" == words ]] || exit 0
printf '%s\\n' "$*" >> .agent/asked
if [[ "$2" == words ]]; then
  [[ -f .agent/words.said ]] || exit 1
  cat .agent/words.said
  exit 0
fi
[[ -f .agent/notices.hang ]] && exec sleep 60
[[ -f .agent/notices.break ]] && exit 1
into=''
while (( $# > 0 )); do
  [[ "$1" == --into ]] && into="$2"
  shift
done
for part in brain person after; do
  [[ -f ".agent/notices.$part" ]] && cat ".agent/notices.$part" > "$into$part"
done
exit 0
`;

/** a repo whose dispatcher is the next one, and whose notices are `says` */
const genSampleTell = async (input: {
  slug: string;
  says?: Partial<Record<'brain' | 'person', string>>;
  words?: string;
  hangs?: true;
  breaks?: true;
}) => {
  const repo = await genSampleHookDispatch({
    slug: input.slug,
    files: {},
    instead: {
      'hooks.dispatch.sh': readFileSync(getHookDispatcherPath(), 'utf8'),
      'run.bun.rhachet-roles.bc': AID,
    },
  });
  const at = (name: string) => join(repo.gitroot, '.agent', name);
  const put = (name: string, content: string) =>
    writeFileSync(at(name), content);
  if (input.says?.brain) put('notices.brain', input.says.brain);
  if (input.says?.person) put('notices.person', input.says.person);
  if (input.words) put('words.said', input.words);
  if (input.hangs) put('notices.hang', '');
  if (input.breaks) put('notices.break', '');

  // a note of each part that says a word, told once, and the two drafts of what this turn was told
  const parts = Object.keys(input.says ?? {});
  for (const part of parts) put(`note.${part}`, '');
  put('draft.brain', 'brain');
  put('draft.whole', 'whole');
  put(
    'notices.after',
    [
      ...parts.flatMap((part) => [`rm\t${part}\t${at(`note.${part}`)}`]),
      `mv\tbrain\t${at('draft.brain')}\t${at('told')}`,
      `mv\twhole\t${at('draft.whole')}\t${at('told')}`,
      '',
    ].join('\n'),
  );
  return {
    ...repo,

    /** which notes are left, and which draft counts as told */
    getAllDone: () => ({
      notes: ['brain', 'person'].filter((part) =>
        existsSync(at(`note.${part}`)),
      ),
      told: existsSync(at('told')) ? readFileSync(at('told'), 'utf8') : null,
    }),
    getAsked: () =>
      existsSync(at('asked')) ? readFileSync(at('asked'), 'utf8') : '',
  };
};

describe('hooks.dispatch/tell.sh', () => {
  given('[case1] a word for the brain alone', () => {
    when('[t0] a clone stops', () => {
      const scene = useBeforeAll(async () => {
        const repo = await genSampleTell({
          slug: 'tell-brain',
          says: { brain: '🗜️ tidy is quarantined\n' },
        });
        const said = await repo.fire({
          event: 'Stop',
          rules: [repo.ruleOfLine({ event: 'Stop', does: 'echo fine' })],
          env: { RHACHET_CLONE_SERIAL: 'surfer-1' },
        });
        return {
          said,
          done: repo.getAllDone(),
          asked: repo.getAsked(),
          left: repo.getAllLeft(),
        };
      });

      then('the stop is refused, and the brain reads why', () => {
        expect(scene.said.code).toEqual(2);
        expect(scene.said.stderr).toContain('🗜️ tidy is quarantined');
        expect(scene.said.stderr).toMatchSnapshot();
      });

      then('its note is gone, and this turn counts as told', () => {
        expect(scene.done).toEqual({ notes: [], told: 'whole' });
      });

      then('it asked for this clone, once, and joined no words', () => {
        expect(scene.asked).toContain('--trigg hook://brain.onStop');
        expect(scene.asked).toContain('--clone surfer-1');
        expect(scene.asked.trim().split('\n')).toHaveLength(1);
      });

      then('no file of the event is left', () => {
        expect(scene.left).toEqual([]);
      });
    });

    when('[t1] a hook of the stop refuses it too', () => {
      const scene = useBeforeAll(async () => {
        const repo = await genSampleTell({
          slug: 'tell-both-refuse',
          says: { brain: 'tidy is quarantined\n' },
        });
        const said = await repo.fire({
          event: 'Stop',
          rules: [
            repo.ruleOfLine({
              event: 'Stop',
              does: 'echo "wax the board" >&2; exit 2',
            }),
          ],
        });
        return { said };
      });

      then('one refusal has both words', () => {
        expect(scene.said.code).toEqual(2);
        expect(scene.said.stderr).toContain('wax the board');
        expect(scene.said.stderr).toContain('tidy is quarantined');
      });
    });
  });

  given('[case2] a word for the person alone', () => {
    when('[t0] a clone stops', () => {
      const scene = useBeforeAll(async () => {
        const repo = await genSampleTell({
          slug: 'tell-person',
          says: { person: 'a "keeper" is up\n' },
        });
        const said = await repo.fire({
          event: 'Stop',
          rules: [repo.ruleOfLine({ event: 'Stop', does: 'true' })],
        });
        return { said, done: repo.getAllDone(), asked: repo.getAsked() };
      });

      then('the stop passes, and the person is shown it', () => {
        expect(scene.said.code).toEqual(0);
        expect(JSON.parse(scene.said.stdout)).toEqual({
          systemMessage: 'a "keeper" is up\n',
        });
      });

      then('it took no program to say it', () => {
        expect(scene.asked).not.toContain('mech words');
        expect(scene.done).toEqual({ notes: [], told: 'whole' });
      });
    });
  });

  given('[case3] a word for each', () => {
    const says = { brain: 'tidy is quarantined\n', person: 'a keeper is up\n' };

    when('[t0] the words can be joined', () => {
      const scene = useBeforeAll(async () => {
        const words = '{"decision":"block","reason":"r","systemMessage":"s"}';
        const repo = await genSampleTell({ slug: 'tell-joined', says, words });
        const said = await repo.fire({
          event: 'Stop',
          rules: [repo.ruleOfLine({ event: 'Stop', does: 'true' })],
        });
        return {
          words,
          said,
          done: repo.getAllDone(),
          asked: repo.getAsked(),
          left: repo.getAllLeft(),
        };
      });

      then('one json says both, and naught is on stderr', () => {
        expect(scene.said).toMatchObject({
          code: 0,
          stdout: scene.words,
          stderr: '',
        });
        expect(scene.asked).toContain('--person');
      });

      then('both notes are gone, and no file of the event is left', () => {
        expect(scene.done).toEqual({ notes: [], told: 'whole' });
        expect(scene.left).toEqual([]);
      });
    });

    when('[t1] no one can join them', () => {
      const scene = useBeforeAll(async () => {
        const repo = await genSampleTell({ slug: 'tell-unjoined', says });
        const said = await repo.fire({
          event: 'Stop',
          rules: [repo.ruleOfLine({ event: 'Stop', does: 'true' })],
        });
        return { said, done: repo.getAllDone() };
      });

      then('the stop is refused still', () => {
        expect(scene.said.code).toEqual(2);
        expect(scene.said.stderr).toContain('tidy is quarantined');
      });

      then("the person's word waits, and is not counted as told", () => {
        expect(scene.done).toEqual({ notes: ['person'], told: 'brain' });
      });
    });
  });

  given('[case4] no word of ours', () => {
    when("[t0] one hook's json stands beside another's refusal", () => {
      const scene = useBeforeAll(async () => {
        const words = '{"decision":"block","reason":"both"}';
        const repo = await genSampleTell({ slug: 'tell-json', words });
        const said = await repo.fire({
          event: 'Stop',
          rules: [
            repo.ruleOfLine({
              event: 'Stop',
              does: `echo '{"systemMessage":"tide is out"}'`,
            }),
            repo.ruleOfLine({
              event: 'Stop',
              does: 'echo "wax the board" >&2; exit 2',
            }),
          ],
        });
        return { words, said };
      });

      then('they are joined as well', () => {
        expect(scene.said).toMatchObject({ code: 0, stdout: scene.words });
      });
    });

    when('[t1] a hook answers in json by itself', () => {
      const scene = useBeforeAll(async () => {
        const repo = await genSampleTell({ slug: 'tell-json-alone' });
        const said = await repo.fire({
          event: 'Stop',
          rules: [
            repo.ruleOfLine({
              event: 'Stop',
              does: `echo '{"systemMessage":"tide is out"}'`,
            }),
          ],
        });
        return { said, asked: repo.getAsked() };
      });

      then('it goes on as it wrote it', () => {
        expect(scene.said.code).toEqual(0);
        expect(scene.said.stdout.trim()).toEqual(
          '{"systemMessage":"tide is out"}',
        );
        expect(scene.asked).not.toContain('mech words');
      });
    });
  });

  given('[case5] a boot', () => {
    const says = { brain: 'tidy is quarantined\n' };

    when('[t0] a hook adds its text', () => {
      const scene = useBeforeAll(async () => {
        const repo = await genSampleTell({ slug: 'tell-boot', says });
        const said = await repo.fire({
          event: 'SessionStart',
          payload: { source: 'startup' },
          rules: [
            repo.ruleOfLine({ event: 'SessionStart', does: 'echo aloha' }),
          ],
        });
        return { said, done: repo.getAllDone(), asked: repo.getAsked() };
      });

      then('the brain reads both, and the boot goes on', () => {
        expect(scene.said.code).toEqual(0);
        expect(scene.said.stdout).toEqual('aloha\ntidy is quarantined\n');
        expect(scene.asked).toContain('--trigg hook://brain.onBoot');
        expect(scene.done.told).toEqual('whole');
      });
    });

    when('[t1] a hook answers in json', () => {
      const scene = useBeforeAll(async () => {
        const repo = await genSampleTell({ slug: 'tell-boot-json', says });
        const said = await repo.fire({
          event: 'SessionStart',
          payload: { source: 'startup' },
          rules: [
            repo.ruleOfLine({
              event: 'SessionStart',
              does: `echo '{"systemMessage":"aloha"}'`,
            }),
          ],
        });
        return { said, done: repo.getAllDone() };
      });

      then('its json is whole, and ours waits for the first stop', () => {
        expect(scene.said.code).toEqual(0);
        expect(scene.said.stdout.trim()).toEqual('{"systemMessage":"aloha"}');
        expect(scene.done).toEqual({ notes: ['brain'], told: null });
      });
    });
  });

  given('[case6] notices that no one is to hear, or that never come', () => {
    when('[t0] the clone runs one prompt and is gone', () => {
      const scene = useBeforeAll(async () => {
        const repo = await genSampleTell({
          slug: 'tell-leaf',
          says: { brain: 'tidy is quarantined\n' },
        });
        const said = await repo.fire({
          event: 'Stop',
          rules: [repo.ruleOfLine({ event: 'Stop', does: 'true' })],
          env: { RHACHET_CLONE_LEAF: '1' },
        });
        return { said, asked: repo.getAsked() };
      });

      then('it is asked naught, and told naught', () => {
        expect(scene.said).toMatchObject({ code: 0, stdout: '', stderr: '' });
        expect(scene.asked).toEqual('');
      });
    });

    when('[t1] a guard is asked', () => {
      const scene = useBeforeAll(async () => {
        const repo = await genSampleTell({
          slug: 'tell-guard',
          says: { brain: 'tidy is quarantined\n' },
        });
        const said = await repo.fire({
          rules: [repo.ruleOfLine({ does: 'true' })],
        });
        return { said, asked: repo.getAsked() };
      });

      then('no notice is looked for', () => {
        expect(scene.said).toMatchObject({ code: 0, stdout: '', stderr: '' });
        expect(scene.asked).toEqual('');
      });
    });

    when('[t2] they hang', () => {
      const scene = useBeforeAll(async () => {
        const repo = await genSampleTell({
          slug: 'tell-hang',
          says: { brain: 'tidy is quarantined\n' },
          hangs: true,
        });
        const said = await repo.fire({
          event: 'Stop',
          rules: [repo.ruleOfLine({ event: 'Stop', does: 'echo fine' })],
        });
        return { said, done: repo.getAllDone(), left: repo.getAllLeft() };
      });

      then(
        'the stop goes on, and the person is told why there are none',
        () => {
          expect(scene.said).toMatchObject({ code: 0, stderr: '' });
          expect(scene.said.wallMs).toBeLessThan(15_000);
          expect(JSON.parse(scene.said.stdout)).toMatchSnapshot();
        },
      );

      then('no notice is lost, and no file of the event is left', () => {
        expect(scene.done).toEqual({ notes: ['brain'], told: null });
        expect(scene.left).toEqual([]);
      });
    });

    when('[t3] they hang as a hook refuses the stop', () => {
      const scene = useBeforeAll(async () => {
        const words = '{"decision":"block","reason":"r","systemMessage":"s"}';
        const repo = await genSampleTell({
          ...{ slug: 'tell-hang-refused', words, hangs: true },
        });
        const said = await repo.fire({
          event: 'Stop',
          rules: [
            repo.ruleOfLine({
              event: 'Stop',
              does: 'echo "wax the board" >&2; exit 2',
            }),
          ],
        });
        return { words, said, asked: repo.getAsked() };
      });

      then('the refusal and that word are joined', () => {
        expect(scene.said).toMatchObject({ code: 0, stdout: scene.words });
        expect(scene.asked).toContain('--person');
      });
    });

    when('[t4] they hang at a boot', () => {
      const scene = useBeforeAll(async () => {
        const repo = await genSampleTell({
          ...{ slug: 'tell-hang-boot', hangs: true },
        });
        return repo.fire({
          event: 'SessionStart',
          payload: { source: 'startup' },
          rules: [
            repo.ruleOfLine({ event: 'SessionStart', does: 'echo aloha' }),
          ],
        });
      });

      then('the boot goes on, and the brain is told', () => {
        expect(scene).toMatchObject({ code: 0, stderr: '' });
        expect(scene.stdout).toContain('no one knows');
        expect(scene.stdout).toMatchSnapshot();
      });
    });

    when('[t5] their program breaks', () => {
      const scene = useBeforeAll(async () => {
        const repo = await genSampleTell({
          ...{ slug: 'tell-breaks', breaks: true },
        });
        return repo.fire({
          event: 'Stop',
          rules: [repo.ruleOfLine({ event: 'Stop', does: 'true' })],
        });
      });

      then('the stop goes on, and the person is told how it ended', () => {
        expect(scene.code).toEqual(0);
        expect(JSON.parse(scene.stdout)).toMatchSnapshot();
      });
    });
  });
});
