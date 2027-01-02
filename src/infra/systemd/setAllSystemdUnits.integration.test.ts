import { MalfunctionError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { genSampleSystemdUser } from '@src/.test/infra/genSampleSystemdUser';
import { getUntilSo } from '@src/.test/infra/getUntilSo';

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { delAllSystemdUnits } from './delAllSystemdUnits';
import { getAllSystemdUnits } from './getAllSystemdUnits';
import { getOneSystemdUserDir } from './getOneSystemdUserDir';
import { getOneSystemdUserReach } from './getOneSystemdUserReach';
import { setAllSystemdUnits } from './setAllSystemdUnits';

// systemd reads all of this person's units at each reload, a second or more where there are many
jest.setTimeout(90_000);

const NAME = `rhachet-unittest-${process.pid}`;

describe('setAllSystemdUnits', () => {
  const systemd = genSampleSystemdUser({ slug: 'units' });
  const context = { path: systemd.path, wait: 'PT30S' } as const;
  const wrote = join(genTempDir({ slug: 'units-wrote' }), 'by service');
  const timer = (words: string) => ({
    name: `${NAME}.timer`,
    text: `[Unit]\nDescription=${words}\n[Timer]\nOnCalendar=*-*-* *:*:0/1\nAccuracySec=100ms\nPersistent=true\n[Install]\nWantedBy=timers.target\n`,
  });
  const service = {
    name: `${NAME}.service`,
    text: `[Service]\nType=oneshot\nExecStart=/bin/sh -c "echo began >> '${wrote}'; sleep 2; echo ended >> '${wrote}'"\n`,
  };
  const template = {
    name: `${NAME}@.service`,
    text: '[Service]\nExecStart=/bin/true\n',
  };
  const names = [timer('').name, service.name, template.name];
  afterAll(() => delAllSystemdUnits({ names }, context));

  given('[case1] a timer, its service, and a template', () => {
    when('[t0] they are set', () => {
      then(
        'each is there, linked where a target wants it, and it wakes',
        async () => {
          const { written } = await setAllSystemdUnits(
            { units: [timer('first'), service, template] },
            context,
          );
          expect(written).toEqual(names);
          expect(
            getAllSystemdUnits({ prefix: NAME }).flatMap(({ name, links }) => [
              `${name} ${links}`,
            ]),
          ).toEqual([
            `${NAME}.service none`,
            `${NAME}.timer linked`,
            `${NAME}@.service none`,
          ]);
          await getUntilSo(() => existsSync(wrote));
        },
      );
    });

    when('[t1] they are set again, alike', () => {
      then('systemd is asked one question, and told naught', async () => {
        systemd.takeCalls();
        const { written } = await setAllSystemdUnits(
          { units: [timer('first'), service, template] },
          context,
        );
        expect(written).toEqual([]);

        // a template is no unit itself, so systemd shows it by an instance of it: `one@.service` by `one@show.service`
        expect(systemd.takeCalls()).toEqual([
          `show -p Id,ActiveState,NeedDaemonReload ${NAME}.timer ${NAME}.service ${NAME}@show.service`,
        ]);
      });
    });

    when('[t2] one has other words, and that write was never read', () => {
      then('systemd reads it, and the timer is up all along', async () => {
        writeFileSync(
          join(getOneSystemdUserDir(), `${NAME}.timer`),
          timer('second').text,
        );
        await setAllSystemdUnits(
          { units: [timer('second'), service, template] },
          context,
        );
        expect(systemd.takeCalls().slice(1)).toEqual(['daemon-reload']);
        expect(
          systemd.ask([
            'show',
            '-p',
            'Description,ActiveState',
            '--value',
            `${NAME}.timer`,
          ]),
        ).toEqual('second\nactive\n');
      });
    });
  });

  given('[case2] they are taken away as the service is at work', () => {
    when('[t0] they go', () => {
      then('it goes on to its end, and no file of them is left', async () => {
        const linesOf = (word: string): number =>
          readFileSync(wrote, 'utf8').split(word).length - 1;
        await getUntilSo(() => linesOf('began') > linesOf('ended'));
        const { gone } = await delAllSystemdUnits({ names }, context);
        expect(gone).toEqual(names);
        await getUntilSo(() => linesOf('began') === linesOf('ended'));
        expect(getAllSystemdUnits({ prefix: NAME })).toEqual([]);
        expect(systemd.ask(['list-timers', '--all'])).not.toContain(NAME);
        expect(
          existsSync(
            join(
              getOneSystemdUserDir(),
              'timers.target.wants',
              `${NAME}.timer`,
            ),
          ),
        ).toEqual(false);
      });
    });

    when('[t1] they are asked away again', () => {
      then('there is naught to do, and systemd is not asked', async () => {
        systemd.takeCalls();
        expect(await delAllSystemdUnits({ names }, context)).toEqual({
          gone: [],
        });
        expect(systemd.takeCalls()).toEqual([]);
      });
    });
  });

  given('[case3] a systemd that never answers', () => {
    when('[t0] a unit is set', () => {
      then('it is over as the wait is, a MalfunctionError', async () => {
        const dir = genTempDir({ slug: 'units-mute' });
        writeFileSync(join(dir, 'systemctl'), '#!/bin/sh\nsleep 5\n', {
          mode: 0o755,
        });
        const error = await getError(
          setAllSystemdUnits(
            { units: [service] },
            { path: `${dir}:/usr/bin:/bin`, wait: 'PT0.3S' },
          ),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
      });
    });
  });
});

describe('getOneSystemdUserReach', () => {
  given('[case1] this person’s own systemd', () => {
    when('[t0] it is asked', () => {
      then('it can wake a unit', async () => {
        const { word } = await getOneSystemdUserReach({
          path: process.env['PATH'] ?? '',
          wait: 'PT10S',
        });
        expect(['always', 'login']).toContain(word);
      });
    });
  });

  given('[case2] a box with none', () => {
    when('[t0] it is asked', () => {
      then(
        'it can’t, and says why, in its own words where it has any',
        async () => {
          const dir = genTempDir({ slug: 'reach-none' });
          expect(
            await getOneSystemdUserReach({ path: dir, wait: 'PT10S' }),
          ).toEqual({
            word: 'none',
            why: 'MalfunctionError: systemctl did not start',
            silentFor: null,
          });
          writeFileSync(
            join(dir, 'systemctl'),
            '#!/bin/sh\necho "Failed to connect to bus: No medium found" >&2\nexit 1\n',
            { mode: 0o755 },
          );
          expect(
            await getOneSystemdUserReach({ path: dir, wait: 'PT10S' }),
          ).toEqual({
            word: 'none',
            why: 'Failed to connect to bus: No medium found',
            silentFor: null,
          });
        },
      );
    });
  });

  given('[case3] one that never answers', () => {
    when('[t0] it is asked', () => {
      then('it says for how long it was waited on', async () => {
        const dir = genTempDir({ slug: 'reach-mute' });
        writeFileSync(
          join(dir, 'systemctl'),
          '#!/bin/sh\nexec /bin/sleep 5\n',
          { mode: 0o755 },
        );
        expect(
          await getOneSystemdUserReach({ path: dir, wait: 'PT0.3S' }),
        ).toEqual({
          word: 'none',
          why: 'MalfunctionError: systemd gave no answer in time',
          silentFor: 'PT0.3S',
        });
      });
    });
  });
});
