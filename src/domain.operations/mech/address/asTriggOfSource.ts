import type { RoleTriggKind } from '@src/domain.objects/RoleTrigg';
import { asWordsOfCommand } from '@src/domain.operations/invoke/asWordsOfCommand';

import { asTriggOfAddress, type TriggAddressed } from './asTriggOfAddress';

/** how each kind's source is written, to show where one is not */
const SAMPLES: Record<RoleTriggKind, string> = {
  hook: 'hook://brain.onTool',
  cron: 'rhx get cron://PT1H --output echo',
  sock: 'rhx get sock://github.events --output echo',
};

/**
 * .what = an entry's `source` → the trigg it names, and how many events one invocation takes at most;
 *   or why it is no source of its kind
 * .why = rhachet never runs that command (`[g007]`). it reads the address off it, so any word that it
 *   would not act on is refused where it is written
 *
 * .note = `eventsMost` is null for a hook and a cron, whose invocation is always for one event
 */
export const asTriggOfSource = (input: {
  kind: RoleTriggKind;
  source: string;
}):
  | { trigg: TriggAddressed; eventsMost: number | null; lack: null }
  | { trigg: null; eventsMost: null; lack: string } => {
  const { kind, source } = input;
  const sample = SAMPLES[kind];
  const asLack = (lack: string) =>
    ({ trigg: null, eventsMost: null, lack }) as const;
  const asRead = (read: { address: string; eventsMost: number | null }) => {
    const { trigg, lack } = asTriggOfAddress({ address: read.address });
    if (lack !== null) return asLack(lack);
    if (trigg.kind !== kind)
      return asLack(
        `'${read.address}' is no ${kind}, though it is under \`${kind}\``,
      );
    return { trigg, eventsMost: read.eventsMost, lack: null };
  };

  // a hook's is its address alone
  if (kind === 'hook') return asRead({ address: source, eventsMost: null });

  // any other's is the command that gets its events
  const { words, lack } = asWordsOfCommand({ command: source });
  if (lack !== null) return asLack(`${lack}. write it as '${sample}'`);
  const [bin, verb, address = '', ...flags] = words;
  if (bin !== 'rhx' || verb !== 'get' || !address.includes('://'))
    return asLack(
      `'${source}' is no command that gets its events. write it as '${sample}'`,
    );

  // `--output echo` is owed, and `--limit` is a sock's alone
  const read = asFlagsOfSource({ flags });
  if (read.lack !== null)
    return asLack(`${read.lack}. write it as '${sample}'`);
  if (read.output !== 'echo')
    return asLack(`it lacks \`--output echo\`. write it as '${sample}'`);
  if (read.limit === null)
    return asRead({ address, eventsMost: kind === 'sock' ? 1 : null });
  if (kind !== 'sock')
    return asLack(`it has \`--limit\`, and a tick is always one`);
  if (!/^[1-9]\d{0,5}$/.test(read.limit))
    return asLack(
      `its \`--limit\` is '${read.limit}'. write a whole number, one at least`,
    );
  return asRead({ address, eventsMost: Number(read.limit) });
};

/**
 * .what = the two flags a source may have, each said once
 */
const asFlagsOfSource = (input: {
  flags: string[];
  read?: { output: string | null; limit: string | null };
}):
  | { output: string | null; limit: string | null; lack: null }
  | { output: null; limit: null; lack: string } => {
  const read = input.read ?? { output: null, limit: null };
  const asLack = (lack: string) =>
    ({ output: null, limit: null, lack }) as const;
  const [flag, value, ...rest] = input.flags;
  if (flag === undefined) return { ...read, lack: null };

  const key =
    flag === '--output' ? 'output' : flag === '--limit' ? 'limit' : null;
  if (!key)
    return asLack(
      `it has \`${flag}\`, and a source takes \`--output echo\` and \`--limit <n>\` alone`,
    );
  if (read[key] !== null) return asLack(`it has \`${flag}\` twice`);
  if (value === undefined) return asLack(`its \`${flag}\` has no value`);
  return asFlagsOfSource({ flags: rest, read: { ...read, [key]: value } });
};
