import { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { SAMPLE_PIN_SINCE } from './genSampleCloneBrainPin';

/**
 * .what = an in-memory CloneOndisk with fixed, fake values; no disk touched
 * .why = a unit test of a transformer needs a clone object, never a temp repo, and one
 *   shared builder keeps that sample from a fork across test files
 */
export const genSampleCloneOndiskInmem = (input: {
  slug: string | null;
}): CloneOndisk =>
  new CloneOndisk({
    serial: '49b41f88-0000-4000-8000-000000000000',
    slug: input.slug,
    actor: { repoPath: '/repo', exid: 'repo=ambient' },
    socketEligible: true,
    spawnedAt: SAMPLE_PIN_SINCE,
    hostHash: 'host',
    hostPid: 1,
    hostPidStartedAt: SAMPLE_PIN_SINCE,
    historyDir: '/repo/history',
  });
