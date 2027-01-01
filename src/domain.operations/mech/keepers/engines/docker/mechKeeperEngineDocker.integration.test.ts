import { ConstraintError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleSystemdUser } from '@src/.test/infra/genSampleSystemdUser';
import type { MechKeeperEngineStandIn } from '@src/domain.objects/mech/MechKeeperEngine';

import { execFile, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { mechKeeperEngineDocker } from './mechKeeperEngineDocker';

jest.setTimeout(90_000);

const IMAGE = 'bash:3.2';
const LOOP = 'while :; do sleep 1; done';

/** what a docker of the person's own says of itself */
const INFO_OWN = {
  SecurityOptions: ['name=seccomp,profile=builtin', 'name=rootless'],
  CgroupDriver: 'systemd',
  CgroupVersion: '2',
};

/** docker's own cli. it asks the stand-in, which this process answers: so it is never waited on in sync */
const docker = async (
  args: string[],
  env: Record<string, string> = {},
): Promise<string> =>
  (
    await promisify(execFile)('docker', args, {
      env: { ...process.env, ...env },
    })
  ).stdout.trim();

const getOneFact = (name: string, fact: string): Promise<string> =>
  docker(['inspect', '--format', `{{${fact}}}`, name]);
const PARENT = '.HostConfig.CgroupParent';
const PID = '.State.Pid';

const getSocketOf = (standIn: MechKeeperEngineStandIn): string =>
  (standIn.env['DOCKER_HOST'] ?? '').replace('unix://', '');

describe('mechKeeperEngineDocker', () => {
  given('[case1] a docker that is not the person’s own, or not there', () => {
    const envWas = { ...process.env };
    afterEach(() => {
      for (const key of ['DOCKER_HOST', 'DOCKER_CONTEXT', 'DOCKER_CONFIG']) {
        delete process.env[key];
        if (envWas[key] !== undefined) process.env[key] = envWas[key];
      }
    });
    const boxes = [{ slice: 'a.slice', node: 'a.slice' }];
    const listen = async (
      server: ReturnType<typeof createServer>,
    ): Promise<string> => {
      // short, since the path of a socket has room for 107 bytes alone, and a worktree's own may take them all
      const dir = mkdtempSync('/tmp/rhachet-dk.');
      const path = join(dir, 's');
      server.once('close', () => rmSync(dir, { recursive: true, force: true }));
      await new Promise<void>((done) => server.listen(path, done));
      return path;
    };
    const genDockerThatSays = (info: unknown) =>
      createHttpServer((_, answer) => answer.end(JSON.stringify(info)));

    when('[t0] its reach is asked', () => {
      then('none there: absent, and it keeps naught', async () => {
        process.env['DOCKER_HOST'] = 'unix:///nowhere/docker.sock';
        expect(await mechKeeperEngineDocker.getOneReach()).toEqual('absent');
        expect(
          await mechKeeperEngineDocker.getAllKeptOfBoxes({ boxes }),
        ).toEqual([]);
      });
      then('one on another host: unboxable', async () => {
        process.env['DOCKER_HOST'] = 'ssh://someone@example.com';
        expect(await mechKeeperEngineDocker.getOneReach()).toEqual('unboxable');
      });
      then('root’s, or one with no systemd: unboxable', async () => {
        for (const info of [
          { ...INFO_OWN, SecurityOptions: ['name=seccomp'] },
          { ...INFO_OWN, CgroupDriver: 'cgroupfs' },
          { ...INFO_OWN, CgroupVersion: '1' },
        ]) {
          const server = genDockerThatSays(info);
          process.env['DOCKER_HOST'] = `unix://${await listen(server)}`;
          expect(await mechKeeperEngineDocker.getOneReach()).toEqual(
            'unboxable',
          );
          server.close();
        }
      });
      then('one that never answers: mute, once its time is over', async () => {
        const server = createServer(() => {});
        process.env['DOCKER_HOST'] = `unix://${await listen(server)}`;
        const began = Date.now();
        const [reach, kept] = await Promise.all([
          mechKeeperEngineDocker.getOneReach(),
          mechKeeperEngineDocker.getAllKeptOfBoxes({ boxes }),
        ]);
        expect(reach).toEqual('mute');
        expect(kept).toEqual(null);
        expect(Date.now() - began).toBeGreaterThan(4_500);
        expect(Date.now() - began).toBeLessThan(8_000);
        server.close();
      });
    });

    when('[t1] a context of docker’s names where it is', () => {
      then('that one is asked, with no word of the cli', async () => {
        const server = genDockerThatSays(INFO_OWN);
        const path = await listen(server);
        const dir = genTempDir({ slug: 'dk-config' });
        const slug = createHash('sha256').update('mine').digest('hex');
        const meta = join(dir, 'contexts/meta', slug, 'meta.json');
        mkdirSync(dirname(meta), { recursive: true });
        writeFileSync(
          meta,
          JSON.stringify({
            Name: 'mine',
            Endpoints: { docker: { Host: `unix://${path}` } },
          }),
        );
        writeFileSync(join(dir, 'config.json'), '{"currentContext":"mine"}');
        delete process.env['DOCKER_HOST'];
        delete process.env['DOCKER_CONTEXT'];
        process.env['DOCKER_CONFIG'] = dir;
        expect(await mechKeeperEngineDocker.getOneReach()).toEqual('boxable');
        server.close();
      });
    });
  });

  given('[case2] a docker of the person’s own, and a box', () => {
    const systemd = genSampleSystemdUser({ slug: 'docker' });
    const slug = `rhachetdocker${randomBytes(4).toString('hex')}`;
    const box = { slice: `${slug}.slice`, node: `${slug}.slice` };
    const sliceOwn = `${slug}own.slice`;
    const nameOf = (name: string): string => `${slug}-${name}`;
    const BARE = ['--pull', 'never', '--network', 'none'];
    const run = (name: string, args: string[] = []): string[] => [
      ...['run', '-d', '--name', nameOf(name), ...BARE, ...args],
      ...[IMAGE, '-c', LOOP],
    ];
    const standIn = useBeforeAll(async (): Promise<MechKeeperEngineStandIn> => {
      const reach = await mechKeeperEngineDocker.getOneReach();
      const image = await docker(['image', 'inspect', IMAGE]).catch(() => null);
      if (reach !== 'boxable' || image === null)
        throw new ConstraintError(
          `this test needs a rootless docker that has ${IMAGE}`,
          {
            reach,
            hint: `dockerd-rootless-setuptool.sh install, then docker pull ${IMAGE}`,
          },
        );
      return mechKeeperEngineDocker.genStandIn({ box });
    });
    afterAll(async () => {
      await standIn.close();
      const all = await docker(['ps', '-aq', '--filter', `name=${slug}`]);
      if (all) await docker(['rm', '-f', ...all.split('\n')]);
      systemd.ask(['stop', box.slice, sliceOwn]);
    });
    const getAllOutside = async (): Promise<string[]> =>
      (await standIn.getAllOutsideBox()).flatMap(({ name }) => [name]).sort();

    when('[t0] a container is started by way of the stand-in', () => {
      then('its process is in the slice, and it is of that box', async () => {
        await docker(run('in'), standIn.env);
        const pid = await getOneFact(nameOf('in'), PID);
        expect(readFileSync(`/proc/${pid}/cgroup`, 'utf8')).toContain(
          `/${box.slice}/`,
        );
        const other = { slice: 'other.slice', node: 'other.slice' };
        expect(
          await mechKeeperEngineDocker.getAllKeptOfBoxes({
            boxes: [other, box],
          }),
        ).toEqual([
          {
            box,
            noun: 'container',
            name: nameOf('in'),
            cure: `docker rm -f ${nameOf('in')}`,
          },
        ]);
        expect(await getAllOutside()).toEqual([]);
      });
      then('no one else can come by its socket', () => {
        const dir = dirname(getSocketOf(standIn));
        expect(statSync(dir).mode & 0o777).toEqual(0o700);
      });
    });

    when(
      '[t1] a run is attached, with its stdin, and exits as it likes',
      () => {
        then('both ways and the exit code come through', async () => {
          const child = spawn(
            'docker',
            [
              ...['run', '-i', '--rm', ...BARE, IMAGE],
              ...['-c', 'read -r word; echo "heard $word"; exit 7'],
            ],
            { env: { ...process.env, ...standIn.env } },
          );
          const parts: Buffer[] = [];
          child.stdout.on('data', (part: Buffer) => parts.push(part));
          const exit = new Promise((done) => child.on('close', done));
          child.stdin.end('surf\n');
          expect(await exit).toEqual(7);
          expect(Buffer.concat(parts).toString('utf8')).toEqual('heard surf\n');
        });
        then('an exec comes through too', async () => {
          const args = ['exec', nameOf('in'), 'bash', '-c', 'echo there'];
          expect(await docker(args, standIn.env)).toEqual('there');
        });
      },
    );

    when('[t2] containers are up outside it', () => {
      then('one that its calls never name isn’t told of', async () => {
        await docker(run('before'));
        await docker(['ps'], standIn.env);
        await docker(['ps', '--filter', 'status=created'], standIn.env);
        expect(await getAllOutside()).toEqual([]);
      });
      then('one that they name is told of, once, with its cure', async () => {
        const name = nameOf('before');
        await docker(['ps', '--filter', `name=${name}`], standIn.env);
        await docker(['inspect', name], standIn.env);
        expect(await standIn.getAllOutsideBox()).toEqual([
          {
            box: null,
            noun: 'container',
            name,
            cure: `docker rm -f ${name}`,
          },
        ]);
      });
      then(
        'one with a parent of its own keeps it, and is told of',
        async () => {
          await docker(run('own', ['--cgroup-parent', sliceOwn]), standIn.env);
          expect(await getOneFact(nameOf('own'), PARENT)).toEqual(sliceOwn);
          expect(await getAllOutside()).toEqual([
            nameOf('before'),
            nameOf('own'),
          ]);
        },
      );
      then('one that is down, or gone, is not', async () => {
        await docker(['rm', '-f', nameOf('own')]);
        await docker(['kill', nameOf('before')]);
        expect(await getAllOutside()).toEqual([]);
      });
    });

    when('[t3] compose finds its service up from before', () => {
      then('it is told of; down and up again, it is in the box', async () => {
        const file = join(genTempDir({ slug: 'dk-compose' }), 'compose.yml');
        writeFileSync(
          file,
          [
            `name: ${nameOf('compose')}`,
            'services:',
            '  db:',
            `    image: ${IMAGE}`,
            '    pull_policy: never',
            `    container_name: ${nameOf('db')}`,
            '    network_mode: none',
            `    command: ['-c', '${LOOP}']`,
            '',
          ].join('\n'),
        );
        const compose = (args: string[], env = {}): Promise<string> =>
          docker(['compose', '-f', file, ...args], env);
        await compose(['up', '-d']);
        await compose(['up', '-d'], standIn.env);
        expect(await getAllOutside()).toEqual([nameOf('db')]);
        await compose(['down', '-t', '0'], standIn.env);
        await compose(['up', '-d'], standIn.env);
        expect(await getOneFact(nameOf('db'), PARENT)).toEqual(box.slice);
        expect(await getAllOutside()).toEqual([]);
      });
    });

    when('[t4] a container of the box is down', () => {
      then(
        'it is of the box yet, since docker can start it again',
        async () => {
          await docker(['kill', nameOf('db')]);
          const kept = await mechKeeperEngineDocker.getAllKeptOfBoxes({
            boxes: [box],
          });
          expect(kept?.flatMap(({ name }) => [name]).sort()).toEqual([
            nameOf('db'),
            nameOf('in'),
          ]);
        },
      );
    });

    when('[t5] a stand-in is closed, while a log is followed', () => {
      then('its socket is gone, and what it started goes on', async () => {
        const second = await mechKeeperEngineDocker.genStandIn({ box });
        const child = spawn('docker', ['logs', '-f', nameOf('in')], {
          env: { ...process.env, ...second.env },
          stdio: 'ignore',
        });
        const over = new Promise((done) => child.on('close', done));
        await docker(['version'], second.env);
        await second.close();
        await over;
        expect(existsSync(dirname(getSocketOf(second)))).toEqual(false);
        expect(await getOneFact(nameOf('in'), PID)).not.toEqual('0');
      });
    });
  });
});
