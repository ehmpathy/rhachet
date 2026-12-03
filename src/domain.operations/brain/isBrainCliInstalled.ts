import { getSupportedBrainCommand } from '@src/domain.operations/brain/getSupportedBrainCommand';
import { getAllBrainCliPathResolutions } from '@src/domain.operations/enroll/getAllBrainCliPathResolutions';

/**
 * .what = whether this brain's cli resolves on the PATH of this env
 * .why = `brains auth set` notes a token that no local cli can yet spawn on; one home for the check
 */
export const isBrainCliInstalled = (input: {
  brain: string;
  env: NodeJS.ProcessEnv;
}): boolean =>
  getAllBrainCliPathResolutions({
    bin: getSupportedBrainCommand({ brain: input.brain }).command,
    env: input.env,
  }).length > 0;
