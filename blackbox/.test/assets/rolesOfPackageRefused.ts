import type { TestRoleOfPackage } from '@/blackbox/.test/infra/genTestRolePackage';

const BASH = '#!/usr/bin/env bash\necho tide\n';
const PER = { per: { default: { time: { wall: 'PT2M' } } } };
const EVERY_HOUR = 'rhx get cron://PT1H --output echo';

/**
 * .what = a role that introspect passes; each refused role below is this one, with one lack
 */
export const ROLE_SOUND: TestRoleOfPackage = {
  slug: 'surfer',
  files: {
    'briefs/tide.md': '# tide\n',
    'skills/tide.guard.sh': BASH,
    'boot.yml': "budget: { tokens: 5000 }\nbriefs: { say: ['**/*.md'] }\n",
  },
  build: {
    hooks: {
      onBrain: { onTool: [{ command: 'rhx tide.guard', timeout: 'PT5S' }] },
    },
    mech: {
      budget: PER,
      triggs: {
        cron: [
          { source: EVERY_HOUR, invoke: 'rhx tide.guard' },
          { source: EVERY_HOUR, invoke: 'rhx git.bundle --repo ehmpathy' },
        ],
      },
    },
  },
};

/**
 * .what = the files of the sound role, with these in place of its `boot.yml`
 */
const asFilesWithBoot = (
  boot: Record<string, string>,
): Record<string, string> => ({
  'briefs/tide.md': '# tide\n',
  'skills/tide.guard.sh': BASH,
  ...boot,
});

/**
 * .what = the sound role's budget, with these triggs in place of its own
 */
const asBuildWithTriggs = (
  triggs: Record<string, unknown[]>,
): TestRoleOfPackage['build'] => ({ mech: { budget: PER, triggs } });

/**
 * .what = the sound role's budget, with one hook of the brain by this command
 */
const asBuildWithHook = (hook: {
  event: 'onTool' | 'onStop';
  command: string;
}): TestRoleOfPackage['build'] => ({
  mech: { budget: PER },
  hooks: {
    onBrain: { [hook.event]: [{ command: hook.command, timeout: 'PT5S' }] },
  },
});

/**
 * .what = one role per line of `[g008]`: the one lack it has, and what the refusal has to name
 */
export const ROLES_REFUSED: {
  description: string;
  role: Partial<TestRoleOfPackage>;
  says: string[];
}[] = [
  {
    description: 'no boot.yml',
    role: { files: asFilesWithBoot({}) },
    says: ['boot.yml', 'the role has none', 'tokens: 5000'],
  },
  {
    description: 'a boot.yml with no token budget',
    role: { files: asFilesWithBoot({ 'boot.yml': 'briefs:\n  say: []\n' }) },
    says: ['boot.yml', 'no token budget'],
  },
  {
    description: 'a skill that no budget reaches',
    role: { build: {} },
    says: ['mech.budget', 'tide.guard', "wall: 'PT2M'"],
  },
  {
    description: 'a trigg that no budget reaches',
    role: {
      build: {
        mech: {
          skills: { 'tide.guard': { budget: { time: { wall: 'PT5S' } } } },
          triggs: {
            cron: [
              { source: EVERY_HOUR, invoke: 'rhx git.bundle --repo ehmpathy' },
            ],
          },
        },
      },
    },
    says: ['mech.triggs.cron[', 'git.bundle', 'no budget'],
  },
  {
    description: 'a hook by `bash <file>`',
    role: {
      build: asBuildWithHook({
        event: 'onTool',
        command: 'bash ./inits/wax.sh --fast',
      }),
    },
    says: ['hooks.onBrain.onTool[0]', 'skills/wax.sh', 'rhx wax --fast'],
  },
  {
    description: 'a hook by `node -e`',
    role: {
      build: asBuildWithHook({ event: 'onStop', command: "node -e '0'" }),
    },
    says: ['hooks.onBrain.onStop[0]', 'skills/<name>.sh'],
  },
  {
    description: 'a hook under `triggs`, by `run --init`',
    role: {
      build: asBuildWithTriggs({
        hook: [
          {
            source: 'hook://brain.onStop',
            filter: null,
            invoke: 'rhachet run --init wax',
          },
        ],
      }),
    },
    says: ['mech.triggs.hook[', 'skills/wax.sh', 'rhx wax'],
  },
  {
    description: 'a mech.yml written by hand',
    role: { files: { ...ROLE_SOUND.files, 'mech.yml': 'budget: [\n' } },
    says: ['mech.yml', 'by hand'],
  },
  {
    description: 'a trigg with a key outside the five',
    role: {
      build: asBuildWithTriggs({
        cron: [{ source: EVERY_HOUR, invoke: 'rhx tide.guard', retry: 3 }],
      }),
    },
    says: ['mech.triggs.cron[', 'retry'],
  },
  {
    description: 'a hook with no `filter`',
    role: {
      build: asBuildWithTriggs({
        hook: [{ source: 'hook://brain.onTool', invoke: 'rhx tide.guard' }],
      }),
    },
    says: ['mech.triggs.hook[', 'filter'],
  },
  {
    description: 'a trigg that repeats another',
    role: {
      build: asBuildWithTriggs({
        cron: [
          { source: EVERY_HOUR, invoke: 'rhx tide.guard' },
          { source: EVERY_HOUR, invoke: 'rhx tide.guard' },
        ],
      }),
    },
    says: ['mech.triggs.cron[', 'the same `source` and `invoke`'],
  },
  {
    description: 'a pattern that will not compile',
    role: {
      build: asBuildWithTriggs({
        hook: [
          {
            source: 'hook://brain.onTool',
            filter: { what: 'Write(', when: null },
            invoke: 'rhx tide.guard',
          },
        ],
      }),
    },
    says: ['mech.triggs.hook[', "won't compile"],
  },
  {
    description: 'an `invoke` with a pipe in it',
    role: {
      build: asBuildWithTriggs({
        cron: [{ source: EVERY_HOUR, invoke: 'rhx tide.guard | head' }],
      }),
    },
    says: ['mech.triggs.cron[', 'pipe'],
  },
  {
    description: 'an `invoke` of a skill the package has not',
    role: {
      build: asBuildWithTriggs({
        cron: [{ source: EVERY_HOUR, invoke: 'rhx reef.count' }],
      }),
    },
    says: ['mech.triggs.cron[', 'reef.count', '--repo'],
  },
  {
    description: 'a budget that is mistyped',
    role: {
      build: {
        mech: {
          budget: PER,
          skills: { 'tide.guard': { budget: { tmie: { wall: 'PT5S' } } } },
        },
      },
    },
    says: ['mech.skills.tide.guard.budget', 'tmie'],
  },
  {
    description: 'a budget with no unit',
    role: {
      build: {
        mech: {
          budget: PER,
          skills: {
            'tide.guard': { budget: { iron: { ram: { size: 512 } } } },
          },
        },
      },
    },
    says: ['mech.skills.tide.guard.budget.iron.ram.size', '512'],
  },
  {
    description: 'a budget where it may not be',
    role: {
      build: {
        mech: { budget: { ...PER, sum: { time: { idle: 'PT5M' } } } },
      },
    },
    says: ['mech.budget', 'idle'],
  },
  {
    description: 'a budget above its maximum',
    role: {
      build: {
        mech: {
          budget: { per: { maximum: { time: { wall: 'PT1M' } } } },
          skills: { 'tide.guard': { budget: { time: { wall: 'PT5M' } } } },
        },
      },
    },
    says: ['mech.skills.tide.guard.budget.time.wall', 'PT1M'],
  },
  {
    description: 'a keeper with no reason',
    role: {
      build: {
        mech: { budget: PER, skills: { 'tide.guard': { keeper: {} } } },
      },
    },
    says: ['mech.skills.tide.guard.keeper', 'reason'],
  },
];

/**
 * .what = four roles, three of them with ten faults between them
 */
export const ROLES_OF_ELEVEN_FAULTS: TestRoleOfPackage[] = [
  {
    slug: 'surfer',
    files: asFilesWithBoot({}),
    build: {
      hooks: {
        onBrain: {
          onTool: [{ command: 'bash ./inits/wax.sh', timeout: 'PT5S' }],
          onStop: [{ command: "node -e '0'", timeout: 'PT5S' }],
        },
      },
    },
  },
  {
    slug: 'coach',
    files: { 'skills/say.hello.sh': BASH, 'boot.yml': 'briefs:\n  say: []\n' },
    build: {
      mech: {
        budget: PER,
        skills: {
          'say.helo': { budget: { time: { wall: 'PT1M' } } },
          'say.hello': { keeper: { reason: '' } },
        },
        triggs: {
          hook: [
            {
              source: 'hook://brain.onTool',
              filter: { what: 'Write(', when: null },
              invoke: 'rhx say.hello',
            },
            {
              source: 'hook://brain.onStop',
              filter: null,
              invoke: 'rhachet run --init say.hello',
            },
          ],
        },
      },
    },
  },
  { slug: 'scholar', files: {}, build: {} },
  {
    slug: 'lifeguard',
    files: {},
    build: asBuildWithTriggs({
      cron: [{ source: EVERY_HOUR, invoke: 'rhx reef.count' }],
    }),
  },
];
