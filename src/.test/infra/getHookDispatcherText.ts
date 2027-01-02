import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BIN = join(__dirname, '../../../bin');

/**
 * .what = the next dispatcher, while there is one: every hook test then runs it in the live one's place
 * .why = this repo's own hooks run the live one, so a half-written dispatcher there would lock its author out
 */
const DISPATCHER_NEXT = join(BIN, 'hooks.dispatch.next.sh');
const DISPATCHER = join(BIN, 'hooks.dispatch.sh');

/** the parts of the dispatcher, beside it in `hooks.dispatch/` */
export const HOOK_DISPATCHER_PARTS = [
  'rules',
  'gates',
  'verdicts',
  'merge',
  'tell',
];

/** .what = the dispatcher that each hook test runs and reads */
export const getHookDispatcherPath = (): string =>
  existsSync(DISPATCHER_NEXT) ? DISPATCHER_NEXT : DISPATCHER;

/** .what = the whole text of that dispatcher, its parts after it */
export const getHookDispatcherText = (): string => {
  const parts = HOOK_DISPATCHER_PARTS.flatMap((part) => [
    join(BIN, 'hooks.dispatch', `${part}.sh`),
  ]);
  return [getHookDispatcherPath(), ...parts]
    .flatMap((path) => [readFileSync(path, 'utf-8')])
    .join('\n');
};
