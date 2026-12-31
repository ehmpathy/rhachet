import { delMechNamesOfEnv } from './src/domain.operations/mech/invocation/delMechNamesOfEnv';

// `rhx git.repo.test` is a skill, and what a skill is told is no part of what its tests test
delMechNamesOfEnv({ env: process.env });

/**
 * sanity check that unit tests are only run the 'test' environment
 *
 * usecases
 * - prevent polluting prod state with test data
 * - prevent executing financially impacting mutations
 */
if (
  (process.env.NODE_ENV !== 'test' || process.env.STAGE) &&
  process.env.I_KNOW_WHAT_IM_DOING !== 'true'
)
  throw new Error(`unit-test is not targeting stage 'test'`);
