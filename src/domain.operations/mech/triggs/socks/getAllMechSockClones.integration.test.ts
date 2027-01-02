import { genTempDir, given, then, when } from 'test-fns';

import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';
import {
  genSampleMechTriggDeclared,
  genSampleMechTriggsView,
} from '@src/.test/assets/genSampleMechTriggs';
import { ContextCli } from '@src/domain.objects/ContextCli';

import { getAllMechSockClones } from './getAllMechSockClones';

const TRIGG = 'sock://github.events';
const OWN = { repo: '.this', role: 'any' };
const SURFER = { repo: 'surfschool', role: 'surfer' };
const NAMED = '1a2b3c4d-0000-4000-8000-000000000001';
const UNNAMED = '2b3c4d5e-0000-4000-8000-000000000002';

describe('getAllMechSockClones', () => {
  given('[case1] a sock that two roles read, and some clones alive', () => {
    const repo = genTempDir({ slug: 'sock-clones', git: true });
    const context = new ContextCli({ cwd: repo, gitroot: repo });
    beforeAll(async () => {
      for (const [serial, slug] of [
        [NAMED, 'mechanic'],
        [UNNAMED, null],
      ] as const)
        await genSampleCloneOndisk({ repoPath: repo, serial, slug });
    });
    const declared = [
      genSampleMechTriggDeclared({ role: OWN }),
      genSampleMechTriggDeclared({ role: SURFER }),
      genSampleMechTriggDeclared({ role: SURFER, trigg: 'sock://tides' }),
    ];

    when('[t0] the worktree has one of the roles', () => {
      then('it is on, and each clone comes once, as a person types it', () => {
        const view = genSampleMechTriggsView({
          declared,
          tree: [OWN],
          clones: [
            { serial: NAMED, roles: [OWN, SURFER] },
            { serial: UNNAMED, roles: [SURFER] },
            { serial: 'elsewhere', roles: [] },
          ],
        });
        expect(getAllMechSockClones({ trigg: TRIGG, view }, context)).toEqual({
          tree: 'on',
          clones: [
            { serial: NAMED, address: '@:mechanic' },
            { serial: UNNAMED, address: '@:2b3c4d5e' },
          ],
        });
      });
    });

    when('[t1] a clone alone has a role that reads it', () => {
      then('the worktree is off', () => {
        const view = genSampleMechTriggsView({
          declared,
          tree: [OWN],
          clones: [{ serial: NAMED, roles: [SURFER] }],
        });
        expect(
          getAllMechSockClones({ trigg: 'sock://tides', view }, context),
        ).toEqual({
          tree: 'off',
          clones: [{ serial: NAMED, address: '@:mechanic' }],
        });
      });
    });

    when('[t2] no role reads it', () => {
      then('no one is on it', () => {
        const view = genSampleMechTriggsView({ declared: [] });
        expect(getAllMechSockClones({ trigg: TRIGG, view }, context)).toEqual({
          tree: 'off',
          clones: [],
        });
      });
    });
  });
});
