import { Command } from 'commander';
import { getError, given, then, when } from 'test-fns';
import { z } from 'zod';

import { EXAMPLE_REGISTRY } from '@src/.test/example.use.repo/example.echoRegistry';
import { genMockContextConfigOfUsage } from '@src/.test/genMockContextConfigOfUsage';
import { asLogLines } from '@src/.test/infra/asLogLines';
import { spyOnStdoutLines } from '@src/.test/infra/spyOnStdoutLines';
import { Role } from '@src/domain.objects/Role';
import type { RoleRegistry } from '@src/domain.objects/RoleRegistry';

import { invokeList } from './invokeList';

const schema = { input: z.object({}), output: z.object({}) };

const genProgramOf = (input: { registries: RoleRegistry[] }): Command => {
  const program = new Command();
  invokeList(
    { program },
    genMockContextConfigOfUsage({
      isExplicit: true,
      registries: input.registries,
    }),
  );
  return program;
};

const genProgram = (input: { roles: Role[] }): Command =>
  genProgramOf({ registries: [{ ...EXAMPLE_REGISTRY, roles: input.roles }] });

describe('invokeList (integration)', () => {
  const stdout = spyOnStdoutLines();
  beforeEach(() => stdout.mockClear());

  given('[case1] a role with solid and rigid skills', () => {
    const program = genProgram({
      roles: [
        new Role({
          slug: 'surfer',
          name: 'Surfer',
          purpose: 'ride waves',
          readme: { uri: 'readme.md' },
          traits: [],
          skills: {
            solid: { paddle: schema },
            rigid: { 'wave.pick': schema },
            dirs: [],
          },
          briefs: { dirs: [] },
        }),
      ],
    });

    when('[t0] list --role is asked', () => {
      then('it lists both kinds, solid first', async () => {
        await program.parseAsync(['list', '--role', 'surfer'], {
          from: 'user',
        });
        const said = asLogLines(stdout).join('\n');
        expect(said).toContain('surfer');
        expect(said.indexOf('paddle')).toBeGreaterThan(-1);
        expect(said.indexOf('wave.pick')).toBeGreaterThan(
          said.indexOf('paddle'),
        );
        expect(said).toMatchSnapshot();
      });
    });

    when('[t1] list --role names a role that is not there', () => {
      then('it is refused, by name', async () => {
        const error = await getError(() =>
          program.parseAsync(['list', '--role', 'notreal'], { from: 'user' }),
        );
        expect(error?.message).toContain('no role named "notreal"');
        expect(error?.message).toMatchSnapshot();
      });
    });
  });

  given('[case3] two repos that each have a role of one slug', () => {
    const program = genProgramOf({
      registries: [
        { ...EXAMPLE_REGISTRY, slug: 'surfschool' },
        { ...EXAMPLE_REGISTRY, slug: 'sailschool' },
      ],
    });

    when('[t0] list --role asks for that slug', () => {
      then('it is refused, and names both repos', async () => {
        const error = await getError(() =>
          program.parseAsync(['list', '--role', 'echoer'], { from: 'user' }),
        );
        expect(error?.message).toContain('multiple roles named "echoer"');
        expect(error?.message).toContain('surfschool');
        expect(error?.message).toContain('sailschool');
        expect(error?.message).toMatchSnapshot();
      });
    });

    when('[t1] list --role asks for another', () => {
      then('the slug they share is listed once', async () => {
        const error = await getError(() =>
          program.parseAsync(['list', '--role', 'notreal'], { from: 'user' }),
        );
        expect(error?.message.split('"echoer"')).toHaveLength(2);
        expect(error?.message).toMatchSnapshot();
      });
    });
  });

  given('[case4] no role at all', () => {
    when('[t0] list --role asks for one', () => {
      then('it is refused, and says where to declare one', async () => {
        const error = await getError(() =>
          genProgram({ roles: [] }).parseAsync(['list', '--role', 'surfer'], {
            from: 'user',
          }),
        );
        expect(error?.message).toContain('getRoleRegistries()');
        expect(error?.message).not.toContain('one of these roles');
        expect(error?.message).toMatchSnapshot();
      });
    });
  });

  given('[case2] the example registry', () => {
    const program = genProgram({ roles: EXAMPLE_REGISTRY.roles });

    when('[t0] list --role echoer is asked', () => {
      then('it lists its rigid skill', async () => {
        await program.parseAsync(['list', '--role', 'echoer'], {
          from: 'user',
        });
        const said = asLogLines(stdout).join('\n');
        expect(said).toMatch(/\becho$/m);
        expect(said).toMatchSnapshot();
      });
    });
    when('[t1] list --repo is asked', () => {
      then(
        'it lists the roles of that repo, each with its purpose',
        async () => {
          await genProgram({ roles: EXAMPLE_REGISTRY.roles }).parseAsync(
            ['list', '--repo', EXAMPLE_REGISTRY.slug],
            { from: 'user' },
          );
          const said = asLogLines(stdout).join('\n');
          expect(said).toContain('echoer · ');
          expect(said).toMatchSnapshot();
        },
      );
      then('a repo that is not there is refused, by name', async () => {
        const error = await getError(() =>
          genProgram({ roles: [] }).parseAsync(['list', '--repo', 'notreal'], {
            from: 'user',
          }),
        );
        expect(error?.message).toContain('no repo named "notreal"');
        expect(error?.message).toMatchSnapshot();
      });
    });
    when('[t2] list is asked of neither', () => {
      then('it lists each repo, with its roles below it', async () => {
        await genProgram({ roles: EXAMPLE_REGISTRY.roles }).parseAsync(
          ['list'],
          { from: 'user' },
        );
        const said = asLogLines(stdout).join('\n');
        expect(said).toContain(`└─ ${EXAMPLE_REGISTRY.slug}`);
        expect(said).toContain('echoer · ');
        expect(said).toMatchSnapshot();
      });
    });
  });
});
