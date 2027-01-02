import { MalfunctionError } from 'helpful-errors';
import { toMilliseconds } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { getHookDispatcherText } from '@src/.test/infra/getHookDispatcherText';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { RUN_LACK_OPENERS } from '@src/domain.operations/invoke/constants';

import {
  HOOK_DISPATCH_MANIFEST_FIELDS,
  HOOK_DISPATCH_MANIFEST_HEAD,
  HOOK_DISPATCH_MANIFEST_VERSION,
} from './asHookDispatchManifestText';
import {
  BRAIN_HOOK_EVENTS,
  CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT,
  HOOK_DISPATCH,
  HOOK_DISPATCH_MATCHER_KEY_OF_BRAIN_HOOK_EVENT,
  HOOK_DISPATCH_MATCHER_LIST,
} from './constants';

describe('hook dispatch manifest contract, typescript against bin/hooks.dispatch.sh', () => {
  given(
    '[case1] the dispatcher bash, which reads what the typescript side writes',
    () => {
      const scene = useBeforeAll(async () => ({
        dispatcher: getHookDispatcherText(),
      }));

      when('[t0] the bash row `read` list is read', () => {
        then(
          'it names the declared fields, in order, then one catch for extra fields',
          () => {
            const readLine = scene.dispatcher
              .split('\n')
              .find((line) =>
                /^\s*while IFS="\$__rhx_dispatch_us" read -r /.test(line),
              );
            if (!readLine)
              throw new MalfunctionError(
                'the dispatcher row `read` line was not found',
                {
                  hint: 'bin/hooks.dispatch/rules.sh changed how it reads a line; update this parity read',
                },
              );
            const names = [
              ...readLine.matchAll(/__rhx_dispatch_f_([a-z]+)/g),
            ].map((match) => match[1]!);
            const namesRead = names.slice(0, names.indexOf('extra') + 1);
            expect(namesRead).toEqual([
              ...HOOK_DISPATCH_MANIFEST_FIELDS,
              'extra',
            ]);
          },
        );
      });

      when('[t1] the bash header check is read', () => {
        then('it reads the version the writer stamps', () => {
          const versions = [
            ...scene.dispatcher.matchAll(
              /'# rhachet hooks\.dispatch manifest (v\d+)/g,
            ),
          ].map((match) => match[1]!);
          expect(versions.length).toBeGreaterThan(0);
          expect([...new Set(versions)]).toEqual([
            HOOK_DISPATCH_MANIFEST_VERSION,
          ]);
          expect(HOOK_DISPATCH_MANIFEST_HEAD).toContain(
            `# rhachet hooks.dispatch manifest ${HOOK_DISPATCH_MANIFEST_VERSION} `,
          );
        });
      });

      when('[t2] the bash exact-list matcher pattern is read', () => {
        then('it equals the declared one', () => {
          const patterns = [
            ...scene.dispatcher.matchAll(
              /__rhx_dispatch_f_matcher" =~ (\S+) \]\]/g,
            ),
          ].map((match) => match[1]!);
          expect(patterns).toEqual([HOOK_DISPATCH_MATCHER_LIST.source]);
        });
      });

      when('[t3] the bash TERM-to-KILL grace is read', () => {
        then('it equals the declared grace', () => {
          const grace = scene.dispatcher.match(/__rhx_dispatch_grace=(\d+)/);
          expect(Number(grace?.[1])).toEqual(HOOK_DISPATCH.timeoutGraceSeconds);
        });
      });

      when('[t4] the bash matcher key table is read', () => {
        // each `case` arm of the key table, as { events, key }
        const arms = (): { events: string[]; key: string }[] =>
          [
            ...scene.dispatcher.matchAll(
              /^\s+([A-Za-z*| ]+)\) __rhx_dispatch_keyname='([a-z_]*)' ;;$/gm,
            ),
          ].map((match) => ({
            events: match[1]!.split('|').map((event) => event.trim()),
            key: match[2]!,
          }));

        then('its catch-all arm reads no key', () => {
          const catchAll = arms().filter((arm) => arm.events.includes('*'));
          expect(catchAll).toEqual([{ events: ['*'], key: '' }]);
        });

        then('each wired event reads the key the typescript declares', () => {
          const keyOfEvent = (claudeEvent: string): string =>
            (
              arms().find((arm) => arm.events.includes(claudeEvent)) ??
              arms().find((arm) => arm.events.includes('*'))
            )?.key ?? '';
          const keysRead = BRAIN_HOOK_EVENTS.map((event) => ({
            event,
            key: keyOfEvent(CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT[event]),
          }));
          const keysDeclared = BRAIN_HOOK_EVENTS.map((event) => ({
            event,
            key: HOOK_DISPATCH_MATCHER_KEY_OF_BRAIN_HOOK_EVENT[event] ?? '',
          }));
          expect(keysRead).toEqual(keysDeclared);
        });
      });

      when('[t5] the bash export of a held stop is read', () => {
        then('it exports the var a stop rule reads', () => {
          const names = [
            ...scene.dispatcher.matchAll(/export (RHACHET_[A-Z_]+)=1/g),
          ].map((match) => match[1]!);
          expect(names).toEqual([HOOK_DISPATCH.envStopHeld]);
        });
      });

      when('[t6] each wait of the bash is read', () => {
        const secondsOf = (limit: keyof typeof MECH_BUILTIN_LIMITS.hooks) =>
          toMilliseconds(MECH_BUILTIN_LIMITS.hooks[limit]) / 1000;
        const waitOf = (name: string): number =>
          Number(
            scene.dispatcher.match(
              new RegExp(`^\\s*__rhx_dispatch_${name}=(\\d+)$`, 'm'),
            )?.[1],
          );

        then('the least span of an event is `hookFloor`', () => {
          expect(waitOf('span')).toEqual(secondsOf('hookFloor'));
        });

        then('a settler has `hookWordsWait` to say a word', () => {
          expect(waitOf('words_wait')).toEqual(secondsOf('hookWordsWait'));
        });

        then('a program of rhachet has `hookAidWait` to answer', () => {
          expect(waitOf('aid_wait')).toEqual(secondsOf('hookAidWait'));
        });
      });

      when('[t7] the bash trigg table is read', () => {
        then('each wired event has the trigg the typescript declares', () => {
          const triggs = Object.fromEntries(
            [
              ...scene.dispatcher.matchAll(
                /^\s+([A-Za-z]+)\) __rhx_dispatch_trigg=(\S+) ;;$/gm,
              ),
            ].map((match) => [match[1]!, match[2]!]),
          );
          expect(triggs).toEqual(
            Object.fromEntries(
              BRAIN_HOOK_EVENTS.map((event) => [
                CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT[event],
                `brain.${event}`,
              ]),
            ),
          );
        });
      });

      when('[t8] the bash pattern of a skill that is not there is read', () => {
        const lack = (): RegExp => {
          const source = scene.dispatcher.match(
            /^__rhx_dispatch_re_lack='(.+)'$/m,
          )?.[1];
          if (!source)
            throw new MalfunctionError(
              'the dispatcher pattern of a lack was not found',
              {
                hint: 'bin/hooks.dispatch/verdicts.sh changed it; update this parity read',
              },
            );
          return new RegExp(source);
        };

        then('it fits every way `rhx` says so', () => {
          const openers = Object.values(RUN_LACK_OPENERS).flatMap((of) => [
            of.none('guard.sh'),
            of.many('guard.sh'),
          ]);
          expect(openers).toHaveLength(4);
          for (const opener of openers)
            expect(`✋ ConstraintError: ${opener}`).toMatch(lack());
        });

        then('it fits no other refusal of `rhx`', () => {
          expect('✋ ConstraintError: no role "guard" found').not.toMatch(
            lack(),
          );
        });
      });
    },
  );
});
