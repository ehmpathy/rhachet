import { genTempDir, given, then, when } from 'test-fns';

import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asMechOfAddress } from './asMechOfAddress';
import { asShellAddressOfHook } from './asShellAddressOfHook';

/**
 * .what = a repo with a package's role, its `inits` dir a link into the package, as an init links it
 */
const genRepoWithRoleLinked = (): string => {
  const repoPath = genTempDir({ slug: 'as-shell-address-of-hook' });
  const inits = join(repoPath, 'node_modules/roles-surf/dist/coach/inits');
  mkdirSync(join(inits, 'claude.hooks'), { recursive: true });
  writeFileSync(join(inits, 'claude.hooks/tide.sh'), 'exit 0\n');
  const role = join(repoPath, '.agent/repo=surf/role=coach');
  mkdirSync(role, { recursive: true });
  symlinkSync(inits, join(role, 'inits'));
  writeFileSync(join(repoPath, 'elsewhere.sh'), 'exit 0\n');
  return repoPath;
};

describe('asShellAddressOfHook', () => {
  const repoPath = genRepoWithRoleLinked();
  const asAddress = (command: string) =>
    asShellAddressOfHook({ repo: 'surf', role: 'coach', command, repoPath });

  given('[case1] a command that runs one file of its role', () => {
    const file = 'inits/claude.hooks/tide.sh';
    const link = `.agent/repo=surf/role=coach/${file}`;
    const real = `node_modules/roles-surf/dist/coach/${file}`;

    when('[t0] it is reached by any path to that file', () => {
      then('its address is the one', () => {
        for (const command of [
          `bash ${link}`,
          `bash ./${link} --mode hook`,
          `bash ${join(repoPath, link)}`,
          `bash ${real}`,
          `bash '${join(repoPath, real)}'`,
          `./${link}`,
          'rhachet run --repo surf --role coach --init claude.hooks/tide',
          './node_modules/.bin/rhachet run --init claude.hooks/tide',
          'npx rhachet run --init claude.hooks/tide',
        ])
          expect(asAddress(command)).toEqual(
            `shell://repo=surf/role=coach/file=${file}`,
          );
      });
    });

    when('[t1] the file is gone, and its path is the role own', () => {
      then('the address is by that path still', () => {
        expect(
          asAddress('bash .agent/repo=surf/role=coach/inits/gone.sh'),
        ).toEqual('shell://repo=surf/role=coach/file=inits/gone.sh');
      });
    });
  });

  given('[case2] any other command', () => {
    when('[t0] it runs no one file of its role', () => {
      then('its address is by a hash of it, and an edit is another', () => {
        const commands = [
          'bash elsewhere.sh',
          'bash -c "exit 0"',
          "node -e 'process.exit(0)'",
          `bash .agent/repo=surf/role=coach/inits/a.sh && echo ok`,
          'echo ok',
          'echo okay',
          'bash',
          'rhachet run --init unknown',
        ];
        const addresses = commands.flatMap((command) => [asAddress(command)]);
        for (const address of addresses)
          expect(address).toMatch(
            /^shell:\/\/repo=surf\/role=coach\/call=[0-9a-f]{8}$/,
          );
        expect(new Set(addresses).size).toEqual(commands.length);
      });
    });
  });

  given('[case3] an address of either form', () => {
    when('[t0] it is read back', () => {
      then('it is a plain command of that role', () => {
        for (const command of ['./.agent/repo=surf/role=coach/a.sh', 'echo ok'])
          expect(
            asMechOfAddress({ address: asAddress(command) }),
          ).toMatchObject({ kind: 'shell', repo: 'surf', role: 'coach' });
      });
    });
  });
});
