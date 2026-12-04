import { BrainHookDispatchRule } from '@src/domain.objects/BrainHookDispatchRule';

/**
 * .what = a hook dispatch rule with sane defaults; each case overrides what it tests
 * .why = the dispatch transformers' tests all build rules of this one shape
 */
export const genSampleBrainHookDispatchRule = (
  input: Partial<BrainHookDispatchRule>,
): BrainHookDispatchRule =>
  new BrainHookDispatchRule({
    event: 'PreToolUse',
    matcher: '*',
    timeoutSeconds: 30,
    author: 'repo=demo/role=tester',
    kind: 'foreign',
    path: '',
    frame: '',
    args: [],
    command: 'echo hi',
    when: null,
    ...input,
  });
