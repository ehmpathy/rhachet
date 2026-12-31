import {
  ROLE_TRIGG_HOOK_SOURCES,
  type RoleTriggKind,
} from '@src/domain.objects/RoleTrigg';
import { asMechCronPeriod } from '@src/domain.operations/mech/triggs/crons/asMechCronPeriod';
import { getAllNamesWithinEditDistance } from '@src/utils/getAllNamesWithinEditDistance';

const HOOK_ADDRESSES: string[] = [...ROLE_TRIGG_HOOK_SOURCES];

/** a stream's name: what a dir, a unit, and a flag may each have */
const STREAM = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * .what = what runs a skill: a trigg by its address, or a call by hand, which has none
 */
export interface TriggAddressed {
  kind: RoleTriggKind | 'call';
  address: string;
}

/**
 * .what = the address of a trigg → its kind, or why it is no trigg's
 * .why = a flag, a report, and a file each name a trigg by the same letters (`[i002]`), so each is
 *   read by the one operation, and one that is off by a letter is told what it is near to
 *
 * .note = `call` is no address: it is the word a record and a flag have for no trigg at all
 */
export const asTriggOfAddress = (input: {
  address: string;
}): { trigg: TriggAddressed; lack: null } | { trigg: null; lack: string } => {
  const { address } = input;
  const asTrigg = (kind: TriggAddressed['kind']) =>
    ({ trigg: { kind, address }, lack: null }) as const;
  const asLack = (lack: string) => ({ trigg: null, lack }) as const;
  if (address === 'call') return asTrigg('call');

  // the scheme says the kind
  const [scheme = '', name = ''] = address.split(/:\/\/(.*)/s);
  if (scheme === 'hook') {
    if (HOOK_ADDRESSES.includes(address)) return asTrigg('hook');
    const [near] = getAllNamesWithinEditDistance({
      names: HOOK_ADDRESSES,
      nameTyped: address,
    });
    return asLack(
      near
        ? `'${address}' is no event of the brain. did you mean '${near}'?`
        : `'${address}' is no event of the brain. it is one of ${HOOK_ADDRESSES.join(', ')}`,
    );
  }
  if (scheme === 'cron') {
    const { lack } = asMechCronPeriod({ duration: name });
    return lack === null ? asTrigg('cron') : asLack(lack);
  }
  if (scheme === 'sock') {
    if (STREAM.test(name)) return asTrigg('sock');
    return asLack(
      `'${address}' names no stream. it is letters, digits, dots, and dashes, as 'sock://github.events'`,
    );
  }
  return asLack(
    `'${address}' is no trigg's address. one is 'hook://brain.onTool', 'cron://PT1H', or 'sock://github.events'`,
  );
};
