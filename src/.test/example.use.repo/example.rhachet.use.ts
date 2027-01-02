import type { BrainRepl, RoleRegistry } from '@src/contract/sdk';
import { EXAMPLE_BRAIN } from './example.echoBrain';
import { EXAMPLE_REGISTRY } from './example.echoRegistry';

export const getRoleRegistries = async (): Promise<RoleRegistry[]> => {
  return [EXAMPLE_REGISTRY];
};

export const getBrainRepls = async (): Promise<BrainRepl[]> => {
  return [EXAMPLE_BRAIN];
};
