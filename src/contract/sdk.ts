export { withImmute } from 'domain-objects';
// forward simple-log-methods types for portable consumer imports
export type {
  ContextLogTrail,
  HasContextLogTrail,
  LogLevel,
  LogMethod,
  LogMethods,
  LogTrail,
} from 'simple-log-methods';

export * from '@src/domain.objects';
export { genActor } from '@src/domain.operations/actor/genActor';
export { genBrainContinuables } from '@src/domain.operations/brainContinuation/genBrainContinuables';
export { calcBrainOutputCost } from '@src/domain.operations/brainCost/calcBrainOutputCost';
export { calcBrainTokens } from '@src/domain.operations/brainCost/calcBrainTokens';
export { getAvailableBrains } from '@src/domain.operations/brains/getAvailableBrains';
export { castBriefsToPrompt } from '@src/domain.operations/briefs/castBriefsToPrompt';
export { genCloneInmem as genClone } from '@src/domain.operations/clone.inmem/genCloneInmem';
export { genContextBrain } from '@src/domain.operations/context/genContextBrain';
export { genContextBrainSupplier } from '@src/domain.operations/context/genContextBrainSupplier';
export { getAvailableBrainsInWords } from '@src/domain.operations/context/getAvailableBrainsInWords';
export { getRoleBriefs } from '@src/domain.operations/role/getRoleBriefs';
export { getTemplatePathByCallerPath } from '@src/domain.operations/template/getTemplatePathByCallerPath';
export { getTemplateValFromArtifacts } from '@src/domain.operations/template/getTemplateValFromArtifacts';
export { useTemplate } from '@src/domain.operations/template/useTemplate';
