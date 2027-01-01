import { genTempDir, given, then, when } from 'test-fns';

import { genSampleHookDispatchRule } from '@src/.test/assets/genSampleHookDispatchRule';
import { getActorsRootDir } from '@src/domain.operations/actor/enrolled/getActorsRootDir';
import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { asHookDispatchManifestText } from '@src/domain.operations/brains/dispatch/asHookDispatchManifestText';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { getAllMechCallNodes } from '@src/domain.operations/mech/report/getAllMechCallNodes';

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { asShellAddressOfHook } from './asShellAddressOfHook';
import { getOneMechCallOfAddress } from './getOneMechCallOfAddress';

const genTree = () => {
  const tree = genTempDir({ slug: 'mech-call-of-address' });
  const addressOf = (command: string): string =>
    asShellAddressOfHook({
      repo: '.this',
      role: 'any',
      command,
      repoPath: tree,
    });
  const brainOf = (actor: string): string =>
    getBrainOndiskDir({
      actorDir: join(getActorsRootDir({ repoPath: tree }), actor),
    });
  const setText = (input: { brainDir: string; text: string }): void => {
    const path = getHookDispatchManifestPathOfBrainDir(input);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, input.text);
  };
  const setHook = (input: { brainDir: string; command: string }): string => {
    const shell = addressOf(input.command);
    setText({
      brainDir: input.brainDir,
      text: asHookDispatchManifestText({
        rules: [genSampleHookDispatchRule({ command: input.command, shell })],
      }),
    });
    return shell;
  };
  return { tree, addressOf, brainOf, setHook, setText };
};

describe('getOneMechCallOfAddress', () => {
  given('[case1] hooks that a hash names', () => {
    const repo = genTree();
    const ours = repo.setHook({
      brainDir: join(repo.tree, '.claude'),
      command: 'rhx roles cost --all',
    });
    const ofPeer = repo.setHook({
      brainDir: repo.brainOf('actor.via.hash=0a1b'),
      command: 'rhx tide.look --today',
    });

    when('[t0] one is asked for by its address', () => {
      then('its command is what the manifest runs, of whichever actor', () => {
        const callOf = (address: string): string | null =>
          getOneMechCallOfAddress({ address }, repo);
        expect(callOf(ours)).toEqual('rhx roles cost --all');
        expect(callOf(ofPeer)).toEqual('rhx tide.look --today');
      });
    });

    when('[t1] no manifest has it any more', () => {
      then('there is none', () => {
        const address = repo.addressOf('rhx roles cost --gone');
        expect(getOneMechCallOfAddress({ address }, repo)).toEqual(null);
      });
    });

    when('[t2] the address says by itself what it runs', () => {
      then('there is none, and no manifest is asked', () => {
        for (const address of [
          'skill://repo=.this/role=any/skill=say.hello',
          'shell://repo=.this/role=any/file=hooks%2Ftide.sh',
        ])
          expect(getOneMechCallOfAddress({ address }, repo)).toEqual(null);
      });
    });

    when('[t3] a report has each of them many times', () => {
      then('each is told once, and one not known is left out', () => {
        expect(
          getAllMechCallNodes(
            { skills: [ours, ours, repo.addressOf('rhx gone')] },
            repo,
          ),
        ).toEqual([
          {
            text: 'each hook above that a hash names',
            below: [{ text: ours, below: ['its call = rhx roles cost --all'] }],
          },
        ]);
        expect(getAllMechCallNodes({ skills: [] }, repo)).toEqual([]);
      });
    });
  });

  given('[case2] a worktree whose manifests can’t be read', () => {
    const repo = genTree();
    const actors = getActorsRootDir({ repoPath: repo.tree });

    when(
      '[t0] there is no actor at all, then a broken one and a stray file',
      () => {
        then('there is none, and no fault', () => {
          const address = repo.addressOf('rhx roles cost --all');
          expect(getOneMechCallOfAddress({ address }, repo)).toEqual(null);
          repo.setText({
            brainDir: repo.brainOf('actor.via.hash=0a1b'),
            text: 'not a manifest\n',
          });
          writeFileSync(join(actors, '.gitignore'), '*\n');
          expect(getOneMechCallOfAddress({ address }, repo)).toEqual(null);
        });
      },
    );
  });
});
