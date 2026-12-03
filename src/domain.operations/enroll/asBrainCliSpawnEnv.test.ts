import { given, then, when } from 'test-fns';

import { asBrainAuthTokenFingerprint } from '@src/domain.operations/brain/auth/account/holder/asBrainAuthTokenFingerprint';
import { BRAIN_AUTH_PLACED_ENV_KEY } from '@src/domain.operations/brain/auth/brainAuthEnvKeys';

import { asBrainCliSpawnArgs } from './asBrainCliSpawnArgs';
import {
  asBrainCliSpawnEnv,
  BRAIN_CLI_SPINUP_ENV_DEFAULTS,
} from './asBrainCliSpawnEnv';

// the argv every enroll builds: the boot rides in the system prompt
const ARGS_WITH_BOOT = asBrainCliSpawnArgs({
  configPath:
    '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude/settings.of.repo.json',
  bootMdPath:
    '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude/boot.md',
  passthrough: [],
});

describe('asBrainCliSpawnEnv', () => {
  given('[case1] a caller env and a brain dir', () => {
    when('[t0] the spawn env is built', () => {
      const env = asBrainCliSpawnEnv({
        env: { PATH: '/usr/bin', CLAUDE_CONFIG_DIR: '/home/h/.claude' },
        brainDir: '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude',
        args: ARGS_WITH_BOOT,
        authToken: null,
      });

      then('CLAUDE_CONFIG_DIR is the brain dir', () => {
        expect(env['CLAUDE_CONFIG_DIR']).toEqual(
          '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude',
        );
      });

      then("the caller's other env is kept", () => {
        expect(env['PATH']).toEqual('/usr/bin');
      });

      then('the login store is the shared ~/.claude, via an empty var', () => {
        // '' points claude-code's credential file and its refresh locks at ~/.claude
        expect(env['CLAUDE_SECURESTORAGE_CONFIG_DIR']).toEqual('');
      });
    });
  });

  given('[case5] a caller env that sets the secure-storage dir', () => {
    when('[t0] the spawn env is built', () => {
      const env = asBrainCliSpawnEnv({
        env: {
          PATH: '/usr/bin',
          CLAUDE_SECURESTORAGE_CONFIG_DIR: '/some/other/dir',
        },
        brainDir: '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude',
        args: ARGS_WITH_BOOT,
        authToken: null,
      });

      then('rhachet overrides it, so no clone splits the store', () => {
        expect(env['CLAUDE_SECURESTORAGE_CONFIG_DIR']).toEqual('');
      });
    });
  });

  given('[case7] a caller env that would reopen the CLAUDE.md door', () => {
    // 🔴 the boot rides in the system prompt (asBrainCliSpawnArgs). were the CLAUDE.md
    //   door open too, `CLAUDE.md → AGENTS.md → @boot.md` would load the boot a second
    //   time, after every per-session value, where no new session can read it from cache
    when('[t0] the spawn env is built', () => {
      const env = asBrainCliSpawnEnv({
        env: { PATH: '/usr/bin', CLAUDE_CODE_DISABLE_CLAUDE_MDS: '' },
        brainDir: '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude',
        args: ARGS_WITH_BOOT,
        authToken: null,
      });

      then('the CLAUDE.md door is off, whatever the caller set', () => {
        expect(env['CLAUDE_CODE_DISABLE_CLAUDE_MDS']).toEqual('1');
      });
    });
  });

  given('[case8] an argv that does not carry the boot flag', () => {
    // 🔴 the pair is derived: a spawn whose argv lacks the boot must keep the CLAUDE.md
    //   door open, or the clone boots with no briefs at all
    when('[t0] the spawn env is built', () => {
      const env = asBrainCliSpawnEnv({
        env: { PATH: '/usr/bin' },
        brainDir: '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude',
        args: ['-p', 'hi'],
        authToken: null,
      });

      then('the CLAUDE.md door stays open', () => {
        expect(env).not.toHaveProperty('CLAUDE_CODE_DISABLE_CLAUDE_MDS');
      });
    });

    when('[t1] the caller env already holds the door switch', () => {
      const env = asBrainCliSpawnEnv({
        env: { PATH: '/usr/bin', CLAUDE_CODE_DISABLE_CLAUDE_MDS: '1' },
        brainDir: '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude',
        args: ['-p', 'hi'],
        authToken: null,
      });

      then('the inherited switch is dropped, so the door stays open', () => {
        expect(env).not.toHaveProperty('CLAUDE_CODE_DISABLE_CLAUDE_MDS');
      });
    });
  });

  given('[case2] a caller env from inside a claude session', () => {
    when('[t0] the spawn env is built', () => {
      const env = asBrainCliSpawnEnv({
        env: {
          PATH: '/usr/bin',
          ANTHROPIC_API_KEY: 'sk-test',
          CLAUDECODE: '1',
          CLAUDE_CODE_CHILD_SESSION: '1',
          CLAUDE_CODE_SESSION_ID: 'parent-session',
          CLAUDE_CODE_ENTRYPOINT: 'cli',
          CLAUDE_CODE_SESSION_ATTENDED: '1',
          CLAUDE_CODE_MESSAGING_TOKEN: 'tok',
          CLAUDE_CODE_MESSAGING_SOCKET: '/run/parent.sock',
          CLAUDE_CODE_EXECPATH: '/usr/bin/claude',
          CLAUDE_PID: '4242',
        },
        brainDir: '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude',
        args: ARGS_WITH_BOOT,
        authToken: null,
      });

      then('the CLAUDE_CODE_CHILD_SESSION marker is dropped', () => {
        // inherited, it turns off transcript persistence; say and get go blind
        expect(env).not.toHaveProperty('CLAUDE_CODE_CHILD_SESSION');
      });

      then('every parent-session marker is dropped', () => {
        expect(Object.keys(env).sort()).toEqual(
          [
            'ANTHROPIC_API_KEY',
            'CLAUDE_CODE_DISABLE_CLAUDE_MDS',
            'CLAUDE_CONFIG_DIR',
            'CLAUDE_SECURESTORAGE_CONFIG_DIR',
            'PATH',
            ...Object.keys(BRAIN_CLI_SPINUP_ENV_DEFAULTS),
          ].sort(),
        );
      });

      then('the auth and path env are kept', () => {
        expect(env['ANTHROPIC_API_KEY']).toEqual('sk-test');
        expect(env['PATH']).toEqual('/usr/bin');
      });
    });
  });

  given('[case3] a caller env with no spinup keys', () => {
    when('[t0] the spawn env is built', () => {
      const env = asBrainCliSpawnEnv({
        env: { PATH: '/usr/bin' },
        brainDir: '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude',
        args: ARGS_WITH_BOOT,
        authToken: null,
      });

      then('the clone skips connectors and non-essential startup work', () => {
        expect(env).toMatchObject({
          ENABLE_CLAUDEAI_MCP_SERVERS: 'false',
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
          DISABLE_AUTOUPDATER: '1',
          DISABLE_TELEMETRY: '1',
          DISABLE_ERROR_REPORTING: '1',
        });
      });
    });
  });

  given('[case4] a caller env that sets a spinup key', () => {
    when('[t0] the spawn env is built', () => {
      const env = asBrainCliSpawnEnv({
        env: { PATH: '/usr/bin', ENABLE_CLAUDEAI_MCP_SERVERS: 'true' },
        brainDir: '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude',
        args: ARGS_WITH_BOOT,
        authToken: null,
      });

      then("the caller's value wins over the default", () => {
        expect(env['ENABLE_CLAUDEAI_MCP_SERVERS']).toEqual('true');
      });

      then('the other defaults still apply', () => {
        expect(env['DISABLE_TELEMETRY']).toEqual('1');
      });
    });
  });

  given('[case6] a caller env that still holds a detached host handoff', () => {
    // 🔴 a clone that inherits the host marker reads itself as a host, and its own
    //   `--async` enroll never detaches (F9). the owner drops both keys, so no spawn
    //   path depends on a caller that consumed them first
    when('[t0] the spawn env is built', () => {
      const env = asBrainCliSpawnEnv({
        env: {
          PATH: '/usr/bin',
          RHACHET_CLONE_HOST_DETACHED: '1',
          RHACHET_CLONE_DEPTH_MINTED: '0',
          RHACHET_CLONE_DEPTH: '1',
        },
        brainDir: '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude',
        args: ARGS_WITH_BOOT,
        authToken: null,
      });

      then('neither handoff key reaches the clone', () => {
        expect(env['RHACHET_CLONE_HOST_DETACHED']).toBeUndefined();
        expect(env['RHACHET_CLONE_DEPTH_MINTED']).toBeUndefined();
      });

      then(
        'the clone identity keys pass through to the caller that sets them',
        () => {
          expect(env['RHACHET_CLONE_DEPTH']).toEqual('1');
        },
      );
    });
  });

  given('[case9] a spawn that found a token (case=4)', () => {
    const brainDir =
      '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude';
    const fingerprint = asBrainAuthTokenFingerprint({
      token: 'token.c@example.com.1',
    });

    when('[t0] the caller env holds no credential', () => {
      const env = asBrainCliSpawnEnv({
        env: { PATH: '/usr/bin' },
        brainDir,
        args: ARGS_WITH_BOOT,
        authToken: 'token.c@example.com.1',
      });
      then('the clone carries the token and its fingerprint marker', () => {
        expect(env['CLAUDE_CODE_OAUTH_TOKEN']).toEqual('token.c@example.com.1');
        expect(env[BRAIN_AUTH_PLACED_ENV_KEY]).toEqual(fingerprint);
      });
    });

    when('[t1] the caller env sets its own credential (case=8)', () => {
      const env = asBrainCliSpawnEnv({
        env: { PATH: '/usr/bin', ANTHROPIC_API_KEY: 'sk-test' },
        brainDir,
        args: ARGS_WITH_BOOT,
        authToken: 'token.c@example.com.1',
      });
      then("the caller's credential wins, and naught is placed", () => {
        expect(env['ANTHROPIC_API_KEY']).toEqual('sk-test');
        expect(env).not.toHaveProperty('CLAUDE_CODE_OAUTH_TOKEN');
        expect(env).not.toHaveProperty(BRAIN_AUTH_PLACED_ENV_KEY);
      });
    });

    when(
      '[t2] the caller is a clone that runs on a placed token of its own',
      () => {
        const env = asBrainCliSpawnEnv({
          env: {
            PATH: '/usr/bin',
            CLAUDE_CODE_OAUTH_TOKEN: 'token.a@example.com.1',
            [BRAIN_AUTH_PLACED_ENV_KEY]: asBrainAuthTokenFingerprint({
              token: 'token.a@example.com.1',
            }),
          },
          brainDir,
          args: ARGS_WITH_BOOT,
          authToken: 'token.c@example.com.1',
        });
        then(
          "the child carries its own found token, never the parent's",
          () => {
            expect(env['CLAUDE_CODE_OAUTH_TOKEN']).toEqual(
              'token.c@example.com.1',
            );
            expect(env[BRAIN_AUTH_PLACED_ENV_KEY]).toEqual(fingerprint);
          },
        );
      },
    );
  });

  given('[case10] a spawn that found no token', () => {
    when('[t0] the caller is a clone that runs on a placed token', () => {
      const env = asBrainCliSpawnEnv({
        env: {
          PATH: '/usr/bin',
          CLAUDE_CODE_OAUTH_TOKEN: 'token.a@example.com.1',
          [BRAIN_AUTH_PLACED_ENV_KEY]: asBrainAuthTokenFingerprint({
            token: 'token.a@example.com.1',
          }),
        },
        brainDir: '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude',
        args: ARGS_WITH_BOOT,
        authToken: null,
      });
      then("the parent's placed token and marker are dropped", () => {
        expect(env).not.toHaveProperty('CLAUDE_CODE_OAUTH_TOKEN');
        expect(env).not.toHaveProperty(BRAIN_AUTH_PLACED_ENV_KEY);
      });
    });

    when('[t1] the caller set its own oauth token, with no marker', () => {
      const env = asBrainCliSpawnEnv({
        env: { PATH: '/usr/bin', CLAUDE_CODE_OAUTH_TOKEN: 'sample-not-a-key' },
        brainDir: '/repo/.agent/.actors/actor.via.hash=abc12345/brain/.claude',
        args: ARGS_WITH_BOOT,
        authToken: null,
      });
      then("the caller's token is kept", () => {
        expect(env['CLAUDE_CODE_OAUTH_TOKEN']).toEqual('sample-not-a-key');
      });
    });
  });
});
