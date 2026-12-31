import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

/**
 * .what = read the poller's log so far
 * .why = the log file is the poller's only voice: the url, the code, and the final verdict
 *
 * .note = one read, no existence check before it: a peer that ends the login deletes the log, and
 *         a log that vanished reads as empty, never as a fault
 */
export const getOneAwsSsoLoginLog = (input: { logPath: string }): string =>
  getFileContentOrNull({ path: input.logPath }) ?? '';
