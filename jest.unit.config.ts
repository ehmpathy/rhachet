/**
 * @jest-config-loader esbuild-register
 */
import type { Config } from 'jest';

// ensure tests run in utc, like they will on cicd and on server; https://stackoverflow.com/a/56277249/15593329
process.env.TZ = 'UTC';

// ensure tests run like on local machines, so snapshots are equal on local && cicd
process.env.FORCE_COLOR = 'true';

// https://jestjs.io/docs/configuration
const config: Config = {
  verbose: true,
  reporters: [['default', { summaryThreshold: 0 }]], // ensure we always get a failure summary at the bottom, to avoid the hunt
  testEnvironment: 'node',
  moduleFileExtensions: ['js', 'ts'],
  moduleNameMapper: {
    '^@src/(.*)$': '<rootDir>/src/$1',
    // map esm subpath exports for noble/scure packages
    // handle imports with .js extension (from age-encryption)
    '^@noble/hashes/(.*)\\.js$': '<rootDir>/node_modules/@noble/hashes/$1.js',
    '^@noble/curves/(.*)\\.js$': '<rootDir>/node_modules/@noble/curves/$1.js',
    // handle imports without .js extension
    '^@noble/hashes/([^.]+)$': '<rootDir>/node_modules/@noble/hashes/$1.js',
    '^@noble/curves/([^.]+)$': '<rootDir>/node_modules/@noble/curves/$1.js',
    '^@scure/base$': '<rootDir>/node_modules/@scure/base/index.js',
  },
  transform: {
    '^.+\\.(t|j)sx?$': '@swc/jest',
  },
  transformIgnorePatterns: [
    // transform esm modules that jest needs to handle (supports both npm and pnpm layouts)
    'node_modules/(?!(\\.pnpm/(age-encryption|@noble|@scure|@octokit|universal-user-agent|universal-github-app-jwt)[^/]*/node_modules/(age-encryption|@noble|@scure|@octokit|universal-user-agent|universal-github-app-jwt)/|(age-encryption|@noble|@scure|@octokit|universal-user-agent|universal-github-app-jwt)/))',
  ],
  testMatch: [
    // note: order matters
    '**/*.test.ts',
    '!**/*.acceptance.test.ts',
    '!**/*.integration.test.ts',
    '!**/.yalc/**',
    '!**/.agent/.cache/**',
    // brain dirs hold claude runtime state (plugin caches with their own tests), never repo source
    '!**/.agent/.actors/**',
  ],
  // also keep jest's obsolete-snapshot scan out of the rmsafe trash — a deleted
  // .snap lands there and would otherwise be flagged obsolete (a local-only false
  // positive; the testMatch negation alone does not cover the snapshot scan)
  // an actor's brain dir holds what its brain-cli installs (e.g. plugin marketplaces, with
  // their own tests), so it is no test root
  testPathIgnorePatterns: ['/node_modules/', '/.agent/.cache/', '/.agent/.actors/'],
  setupFilesAfterEnv: ['./jest.unit.env.ts'],

  // reclaim the temp dirs `genTempDir` mints. both keys are required: the setup mints
  // this run's id BEFORE jest forks its workers (a worker inherits only a copy of the
  // env that existed at fork), and the teardown reclaims exactly the dirs that id
  // stamped. wire one alone and every dir is stamped and never reclaimed. the setup is
  // composed (see jest.unit.globalSetup.ts) so a ctrl-c or a kill reclaims too
  globalSetup: './jest.unit.globalSetup.ts',
  globalTeardown: 'test-fns/autoprune.teardown.jest',

  // use 50% of threads to leave headroom for other processes
  maxWorkers: '50%', // https://stackoverflow.com/questions/71287710/why-does-jest-run-faster-with-maxworkers-50
};

// eslint-disable-next-line import/no-default-export
export default config;
