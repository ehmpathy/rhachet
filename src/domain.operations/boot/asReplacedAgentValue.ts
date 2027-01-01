import { BRAIN_DIR_AMBIENT_AGENT } from './constants';

/**
 * .what = the `agent` value of a human's that a write replaced, else null
 * .why = the report names a replaced agent so the human knows the flag that brings it back
 */
export const asReplacedAgentValue = (input: {
  value: unknown;
}): string | null =>
  typeof input.value === 'string' &&
  input.value.trim() !== '' &&
  input.value !== BRAIN_DIR_AMBIENT_AGENT.name
    ? input.value
    : null;
