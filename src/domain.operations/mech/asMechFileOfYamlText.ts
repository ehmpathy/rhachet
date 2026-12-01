import { ConstraintError } from 'helpful-errors';
import {
  isMap,
  isNode,
  isScalar,
  isSeq,
  LineCounter,
  type Pair,
  parseDocument,
} from 'yaml';

import {
  BRAIN_HOOK_EVENTS,
  type BrainHookEvent,
} from '@src/domain.objects/BrainHookEvent';
import {
  CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT,
  CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT,
} from '@src/domain.objects/HookDispatchEvent';
import { MechFile } from '@src/domain.objects/MechFile';
import {
  MechLine,
  type MechLineCost,
  type MechLineKind,
  type MechLineMoment,
} from '@src/domain.objects/MechLine';

const SECTIONS: MechLineKind[] = ['hook', 'cron', 'daemon', 'skill'];
const BREACH_DEFAULT = { runs: 3, window: { seconds: 3600 } };

/**
 * .what = the parse context of one file: its path, its text by line, its line counter
 */
interface MechParseSource {
  path: string;
  lines: string[];
  counter: LineCounter;
}

/**
 * .what = one mech.yml refusal, with its `file:line` and fix kept as fields
 * .why = a file with many lines to change is refused once, with every line listed; the list reads
 *   these fields, never the serialized message
 */
export class MechParseRefusal extends ConstraintError {
  public readonly at: string;
  public readonly found: string;
  public readonly fix: string;
  constructor(input: {
    at: string;
    found: string;
    why: string | null;
    fix: string;
  }) {
    super(input.at, {
      found: input.found,
      ...(input.why ? { why: input.why } : {}),
      fix: input.fix,
    });
    this.at = input.at;
    this.found = input.found;
    this.fix = input.fix;
  }
}

/**
 * .what = refuses at `file:line`, with what was found and the fix
 * .why = every mech.yml refusal names the exact line a human must change
 */
const refuse = (
  input: {
    source: MechParseSource;
    line: number;
    what: string;
    fix: string;
  },
  options?: { why: string | null },
): never => {
  throw new MechParseRefusal({
    at: `${input.source.path}:${input.line}: ${input.what}`,
    found: (input.source.lines[input.line - 1] ?? '').trim(),
    why: options?.why ?? null,
    fix: input.fix,
  });
};

/**
 * .what = run one line's parse; a refusal joins the list and the line is skipped
 * .why = the first `init --hooks` lists every line to move, never one per rerun
 * .note = only a MechParseRefusal is kept; any other error is a defect and throws
 */
const asRefusalCollected = <T>(input: {
  refusals: MechParseRefusal[];
  run: () => T;
}): T | null => {
  try {
    return input.run();
  } catch (error) {
    if (!(error instanceof MechParseRefusal)) throw error;
    input.refusals.push(error);
    return null;
  }
};

/**
 * .what = many mech.yml refusals as one, each line listed with its fix
 */
export class MechParseRefusals extends ConstraintError {
  public readonly refusals: MechParseRefusal[];
  constructor(input: { scope: string; refusals: MechParseRefusal[] }) {
    super(`${input.scope}: ${input.refusals.length} lines to change`, {
      lines: input.refusals.map((refusal) => ({
        at: refusal.at,
        found: refusal.found,
        fix: refusal.fix,
      })),
      fix: 'change each line listed, then run init again',
    });
    this.refusals = input.refusals;
  }
}

/**
 * .what = the refusals a thrown value carries: one, many, or none where it is no parse refusal
 */
export const asMechParseRefusalsOfError = (input: {
  error: unknown;
}): MechParseRefusal[] | null => {
  if (input.error instanceof MechParseRefusals) return input.error.refusals;
  if (input.error instanceof MechParseRefusal) return [input.error];
  return null;
};

/**
 * .what = throw the refusals of a parse: one as itself, more as one refusal that lists each line
 */
export const assertNoMechParseRefusals = (input: {
  scope: string;
  refusals: MechParseRefusal[];
}): void => {
  const [first, ...rest] = input.refusals;
  if (!first) return;
  if (!rest.length) throw first;
  throw new MechParseRefusals(input);
};

/**
 * .what = the 1-based line a yaml node starts on
 */
const lineOf = (input: { source: MechParseSource; node: unknown }): number => {
  const range = isNode(input.node) ? input.node.range : null;
  if (!range) return 1;
  return input.source.counter.linePos(range[0]).line;
};

/**
 * .what = the key of a pair, as a string
 */
const keyOf = (pair: Pair): string =>
  isScalar(pair.key) ? String(pair.key.value) : String(pair.key);

/**
 * .what = a whole number bound, or a refusal that names the key
 */
const asWholeNumber = (input: {
  source: MechParseSource;
  line: number;
  key: string;
  value: unknown;
}): number => {
  const value = isScalar(input.value) ? input.value.value : input.value;
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0)
    return value;
  return refuse({
    source: input.source,
    line: input.line,
    what: `\`${input.key}\` must be a whole number`,
    fix: `${input.key}: <a whole number, e.g. 20>`,
  });
};

/**
 * .what = a scalar value as text, or null where it is empty
 */
const asText = (value: unknown): string | null => {
  const raw = isScalar(value) ? value.value : value;
  if (raw === null || raw === undefined) return null;
  const text = String(raw);
  return text.length ? text : null;
};

/**
 * .what = a boolean key's value, or a refusal
 */
const asBoolean = (input: {
  source: MechParseSource;
  line: number;
  key: string;
  value: unknown;
}): boolean => {
  const raw = isScalar(input.value) ? input.value.value : input.value;
  if (typeof raw === 'boolean') return raw;
  return refuse({
    source: input.source,
    line: input.line,
    what: `\`${input.key}\` is \`true\` or \`false\``,
    fix: `${input.key}: true`,
  });
};

/**
 * .what = a window like `1h`, `30m`, `45s`, `2d`, as seconds
 */
const asWindowSeconds = (input: {
  source: MechParseSource;
  line: number;
  value: unknown;
}): number => {
  const text = asText(input.value) ?? '';
  const found = /^([0-9]+)([smhd])$/.exec(text);
  if (!found)
    return refuse({
      source: input.source,
      line: input.line,
      what: '`breach.window` is a whole number and a unit (s, m, h, d)',
      fix: 'window: 1h',
    });
  const unitSeconds = { s: 1, m: 60, h: 3600, d: 86400 } as const;
  return Number(found[1]) * unitSeconds[found[2] as keyof typeof unitSeconds];
};

/**
 * .what = a `{ runs, window }` breach
 */
const asBreach = (input: {
  source: MechParseSource;
  line: number;
  value: unknown;
  fallback: MechLine['breach'];
}): MechLine['breach'] => {
  if (!isMap(input.value))
    return refuse({
      source: input.source,
      line: input.line,
      what: '`breach` names runs and window',
      fix: 'breach: { runs: 3, window: 1h }',
    });
  const runsNode = input.value.get('runs', true);
  const windowNode = input.value.get('window', true);
  return {
    runs:
      runsNode === undefined
        ? input.fallback.runs
        : asWholeNumber({
            source: input.source,
            line: input.line,
            key: 'breach.runs',
            value: runsNode,
          }),
    window:
      windowNode === undefined
        ? input.fallback.window
        : {
            seconds: asWindowSeconds({
              source: input.source,
              line: input.line,
              value: windowNode,
            }),
          },
  };
};

/**
 * .what = the rhachet form of a claude event name, for the fix of a refusal
 */
const asRhachetFormOfClaudeEvent = (input: {
  claudeEvent: string;
}): { event: BrainHookEvent; when: 'before' | 'after' } | null => {
  for (const event of BRAIN_HOOK_EVENTS) {
    if (CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT[event] === input.claudeEvent)
      return { event, when: 'before' };
    if (CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT[event] === input.claudeEvent)
      return { event, when: 'after' };
  }
  return null;
};

/**
 * .what = parses `on: <event> <matcher>` in rhachet's event words
 */
const asMoment = (input: {
  source: MechParseSource;
  line: number;
  value: unknown;
}): Omit<MechLineMoment, 'when'> => {
  const text = (asText(input.value) ?? '').trim();
  const [eventWord, ...matcherWords] = text.split(/\s+/);
  const matcher = matcherWords.join(' ').trim() || '*';
  const event = BRAIN_HOOK_EVENTS.find((one) => one === eventWord);
  if (event) return { event, matcher };

  // a claude event name: named with its rhachet form
  const rhachetForm = asRhachetFormOfClaudeEvent({
    claudeEvent: eventWord ?? '',
  });
  if (rhachetForm) {
    const matcherPart = matcher === '*' ? '' : ` ${matcher}`;
    const whenPart = rhachetForm.when === 'after' ? ', with `when: after`' : '';
    return refuse(
      {
        source: input.source,
        line: input.line,
        what: `\`on:\` names claude's event ${eventWord}`,
        fix: `on: ${rhachetForm.event}${matcherPart}${whenPart}`,
      },
      {
        why: "a role file names rhachet's brain events; the adapter turns them into claude's",
      },
    );
  }
  // a claude event rhachet places no hook on: named as claude's, with the generic choices
  if (CLAUDE_EVENTS_UNPLACED.includes(eventWord ?? ''))
    return refuse(
      {
        source: input.source,
        line: input.line,
        what: `\`on:\` names claude's event ${eventWord}, which no rhachet event places`,
        fix: `on: <${BRAIN_HOOK_EVENTS.join(' | ')}> <matcher>`,
      },
      {
        why: "a role file names rhachet's brain events; the adapter turns them into claude's",
      },
    );
  return refuse({
    source: input.source,
    line: input.line,
    what: `\`on:\` names no brain event`,
    fix: `on: <${BRAIN_HOOK_EVENTS.join(' | ')}> <matcher>`,
  });
};

/**
 * .what = the claude events no rhachet event lands under, so a line keyed on one is named as a
 *   brain event rather than an unknown word
 */
const CLAUDE_EVENTS_UNPLACED: string[] = [
  'SubagentStop',
  'SubagentStart',
  'PreCompact',
  'SessionEnd',
  'Notification',
];

/**
 * .what = a value of `fits:` or `deny:`, a hook line key: never empty, never a tab
 */
const asJudgedValue = (input: {
  source: MechParseSource;
  line: number;
  key: 'fits' | 'deny';
  value: unknown;
  kind: MechLineKind;
}): string => {
  if (input.kind !== 'hook')
    return refuse({
      source: input.source,
      line: input.line,
      what: `\`${input.key}:\` belongs to a hook: line (this line is under ${input.kind}:)`,
      fix: `move the line under hook:, or drop \`${input.key}:\``,
    });
  const text = asText(input.value) ?? '';
  if (text.includes('\t'))
    return refuse({
      source: input.source,
      line: input.line,
      what: `\`${input.key}:\` contains a tab`,
      fix: 'spell a tab in the regex as [[:space:]] or \\t',
    });
  if (!text.length && input.key === 'fits')
    return refuse({
      source: input.source,
      line: input.line,
      what: '`fits:` is an empty regex, which fits every payload',
      fix: 'name the literal the hook tests, or drop the key',
    });
  if (!text.length)
    return refuse({
      source: input.source,
      line: input.line,
      what: '`deny:` names no message',
      fix: 'deny: <what is forbidden, and the fix>',
    });
  return text;
};

/**
 * .what = the nested `cost:` keys of a line
 */
const asCost = (input: {
  source: MechParseSource;
  line: number;
  value: unknown;
  kind: MechLineKind;
  cost: MechLineCost;
}): MechLineCost => {
  if (!isMap(input.value))
    return refuse({
      source: input.source,
      line: input.line,
      what: '`cost` has nested keys, not a value',
      fix: 'nest it — cost: / pute: / cpu: N',
    });
  // .note = deliberate mutation: one walk over the cost keys fills three locals, `toke`, and the
  //   `pute` and `time` copies (their `cpu`, `reads`, `ram`, `spawns`, `cpuPerMinute`, and `wall`
  //   fills); the input cost is never touched
  const pute = { ...input.cost.pute };
  const time = { ...input.cost.time };
  let toke = input.cost.toke;
  for (const pair of input.value.items) {
    const key = keyOf(pair);
    const line = lineOf({ source: input.source, node: pair.key });
    if (key === 'toke') {
      toke = asWholeNumber({
        source: input.source,
        line,
        key: 'cost.toke',
        value: pair.value,
      });
      continue;
    }
    if ((key !== 'pute' && key !== 'time') || !isMap(pair.value))
      return refuse({
        source: input.source,
        line,
        what: `unknown key \`cost.${key}\``,
        fix: 'the keys are cost.pute.{cpu, reads, ram, spawns} and cost.time.wall',
      });
    for (const leaf of pair.value.items) {
      const leafKey = keyOf(leaf);
      const leafLine = lineOf({ source: input.source, node: leaf.key });
      const full = `cost.${key}.${leafKey}`;
      const asLeaf = (): number =>
        asWholeNumber({
          source: input.source,
          line: leafLine,
          key: full,
          value: leaf.value,
        });
      if (full === 'cost.pute.cpu') {
        pute.cpu = asLeaf();
        continue;
      }
      if (full === 'cost.pute.reads') {
        pute.reads = asLeaf();
        continue;
      }
      if (full === 'cost.pute.ram') {
        pute.ram = asLeaf();
        continue;
      }
      if (full === 'cost.pute.spawns') {
        pute.spawns = asLeaf();
        continue;
      }
      if (full === 'cost.time.wall') {
        time.wall = asLeaf();
        continue;
      }
      if (full === 'cost.pute.cpu.per.min' && input.kind === 'daemon') {
        pute.cpuPerMinute = asLeaf();
        continue;
      }
      return refuse({
        source: input.source,
        line: leafLine,
        what: `unknown key \`${full}\``,
        fix: 'the keys are cost.pute.{cpu, reads, ram, spawns} and cost.time.wall (cost.pute.cpu.per.min on a daemon: line)',
      });
    }
  }
  return { pute, time, toke };
};

/**
 * .what = the refusals for keys no line has, each with its fix
 */
const asRefusalOfFlatKey = (input: {
  key: string;
}): { what: string; why: string | null; fix: string } | null => {
  if (input.key === 'cost.pute')
    return {
      what: 'a flat cost key is not a line key',
      why: null,
      fix: 'nest it — cost: / pute: / cpu: N',
    };
  if (input.key === 'cost.time')
    return {
      what: 'a flat cost key is not a line key',
      why: null,
      fix: 'nest it — cost: / time: / wall: N',
    };
  if (input.key.startsWith('count.'))
    return {
      what: 'a flat count key is not a line key',
      why: null,
      fix: `nest it — cost: / pute: / ${input.key.slice('count.'.length)}: N`,
    };
  if (input.key === 'kind')
    return {
      what: '`kind:` is no line key: the section names the kind',
      why: null,
      fix: 'move the line under hook:, cron:, daemon:, or skill:',
    };
  if (input.key === 'onTool')
    return {
      what: '`onTool:` is no line key',
      why: 'onTool names the tool event; the payload regex key is fits',
      fix: 'fits:',
    };
  return null;
};

/**
 * .what = the line body: its keys, read in file order
 */
interface MechLineDraft {
  name: string;
  kind: MechLineKind;
  sourceLine: number;
  onDraft: { value: Omit<MechLineMoment, 'when'>; line: number } | null;
  whenDraft: { value: 'before' | 'after'; line: number } | null;
  fields: Omit<MechLine, 'name' | 'kind' | 'sourceLine' | 'on'>;
}

/**
 * .what = reads one line's keys into its draft
 */
const asMechLineDraft = (input: {
  source: MechParseSource;
  kind: MechLineKind;
  pair: Pair;
  breach: MechLine['breach'];
}): MechLineDraft => {
  const { source, kind } = input;
  const name = keyOf(input.pair);
  const sourceLine = lineOf({ source, node: input.pair.key });
  if (!isMap(input.pair.value))
    return refuse({
      source,
      line: sourceLine,
      what: `line \`${name}\` names no keys`,
      fix: `${name}: then its keys, indented`,
    });

  const draft: MechLineDraft = {
    name,
    kind,
    sourceLine,
    onDraft: null,
    whenDraft: null,
    fields: {
      run: null,
      timeout: null,
      cost: {
        pute: {
          cpu: null,
          reads: null,
          ram: null,
          spawns: null,
          cpuPerMinute: null,
        },
        time: { wall: null },
        toke: null,
      },
      delegate: null,
      breach: input.breach,
      status: null,
      why: null,
      replaces: [],
      safety: false,
      drop: false,
      fits: null,
      deny: null,
      front: null,
      parent: null,
      unit: null,
      timer: null,
    },
  };
  const fields = draft.fields; // .note = deliberate mutation: the draft fills as the keys read

  for (const pair of input.pair.value.items) {
    const key = keyOf(pair);
    const line = lineOf({ source, node: pair.key });
    const value = pair.value;

    // keys no line has
    const flat = asRefusalOfFlatKey({ key });
    if (flat) {
      const fixOfOnTool =
        key === 'onTool'
          ? (source.lines[line - 1] ?? '').trim().replace(/^onTool:/, 'fits:')
          : null;
      return refuse(
        { source, line, what: flat.what, fix: fixOfOnTool ?? flat.fix },
        { why: flat.why },
      );
    }

    // keys of one section only
    if ((key === 'on' || key === 'when' || key === 'front') && kind !== 'hook')
      return refuse({
        source,
        line,
        what: `\`${key}:\` belongs to a hook: line (this line is under ${kind}:)`,
        fix:
          kind === 'cron'
            ? 'a cron names when it runs by `timer:`'
            : 'move the line under hook:',
      });
    if (
      (key === 'unit' || key === 'timer') &&
      kind !== 'cron' &&
      kind !== 'daemon'
    )
      return refuse({
        source,
        line,
        what: `\`${key}:\` belongs to a cron: or daemon: line (this line is under ${kind}:)`,
        fix: 'move the line under cron: or daemon:',
      });

    if (key === 'on') {
      draft.onDraft = { value: asMoment({ source, line, value }), line };
      continue;
    }
    if (key === 'when') {
      const when = asText(value);
      if (when !== 'before' && when !== 'after')
        return refuse({
          source,
          line,
          what: '`when:` is `before` or `after`',
          fix: 'when: after',
        });
      draft.whenDraft = { value: when, line };
      continue;
    }
    // the keys of one value each
    if (key === 'run') {
      fields.run = asText(value);
      continue;
    }
    if (key === 'status') {
      fields.status = asText(value);
      continue;
    }
    if (key === 'why') {
      fields.why = asText(value);
      continue;
    }
    if (key === 'unit') {
      fields.unit = asText(value);
      continue;
    }
    if (key === 'timer') {
      fields.timer = asText(value);
      continue;
    }
    if (key === 'safety') {
      fields.safety = asBoolean({ source, line, key, value });
      continue;
    }
    if (key === 'drop') {
      fields.drop = asBoolean({ source, line, key, value });
      continue;
    }
    if (key === 'timeout') {
      fields.timeout = { seconds: asWholeNumber({ source, line, key, value }) };
      continue;
    }
    if (key === 'breach') {
      fields.breach = asBreach({ source, line, value, fallback: input.breach });
      continue;
    }
    if (key === 'fits') {
      fields.fits = asJudgedValue({ source, line, key, value, kind });
      continue;
    }
    if (key === 'deny') {
      fields.deny = asJudgedValue({ source, line, key, value, kind });
      continue;
    }
    if (key === 'replaces') {
      fields.replaces = isSeq(value)
        ? value.items.map((item) => asText(item) ?? '').filter(Boolean)
        : (asText(value) ?? '')
            .split(',')
            .map((word) => word.trim())
            .filter(Boolean);
      continue;
    }

    // the cost keys
    if (key === 'cost') {
      fields.cost = asCost({ source, line, value, kind, cost: fields.cost });
      continue;
    }
    if (key === 'cost.toke') {
      fields.cost = {
        ...fields.cost,
        toke: asWholeNumber({ source, line, key, value }),
      };
      continue;
    }
    if (key === 'cost.pute.cpu.per.min') {
      if (kind !== 'daemon')
        return refuse({
          source,
          line,
          what: `\`${key}\` belongs to a daemon: line (this line is under ${kind}:)`,
          fix: 'move the line under daemon:, or price it by cost.pute.cpu',
        });
      fields.cost = {
        ...fields.cost,
        pute: {
          ...fields.cost.pute,
          cpuPerMinute: asWholeNumber({ source, line, key, value }),
        },
      };
      continue;
    }

    // the keys that name another line or command
    if (key === 'in') {
      fields.parent = asText(value);
      if (!fields.parent)
        return refuse({
          source,
          line,
          what: '`in:` names no parent line',
          fix: 'in: <the line that runs and measures this one>',
        });
      continue;
    }
    if (key === 'front') {
      fields.front = asText(value);
      if (!fields.front)
        return refuse({
          source,
          line,
          what: '`front:` names no command',
          fix: 'front: <the run the line had before its swap>',
        });
      continue;
    }

    // the hand-off pair
    if (key === 'delegate') {
      if (!isMap(value))
        return refuse({
          source,
          line,
          what: '`delegate` names cpu and wall',
          fix: 'delegate: { cpu: 95, wall: 120 }',
        });
      const cpu = value.get('cpu', true);
      const wall = value.get('wall', true);
      fields.delegate = {
        cpu:
          cpu === undefined
            ? null
            : asWholeNumber({ source, line, key: 'delegate.cpu', value: cpu }),
        wall:
          wall === undefined
            ? null
            : asWholeNumber({
                source,
                line,
                key: 'delegate.wall',
                value: wall,
              }),
      };
      continue;
    }

    // a key no line has
    return refuse({
      source,
      line,
      what: `unknown key \`${key}\` of a line`,
      fix: 'the keys are on, when, run, timeout, cost, delegate, breach, status, why, replaces, safety, drop, fits, deny, front, in, unit, timer',
    });
  }
  return draft;
};

/**
 * .what = the cross-key rules of one line, checked once all its keys are read
 */
const asMechLineOfDraft = (input: {
  source: MechParseSource;
  draft: MechLineDraft;
  names: Set<string>;
}): MechLine => {
  const { source, draft } = input;
  const { fields } = draft;
  const at = (what: string, fix: string): never =>
    refuse({ source, line: draft.sourceLine, what, fix });

  // the moment: rhachet's event, and its when
  if (draft.whenDraft && !draft.onDraft)
    return refuse({
      source,
      line: draft.whenDraft.line,
      what: '`when:` names the moment of an `on:` event, and the line has no `on:`',
      fix: 'on: <event> <matcher>',
    });
  const when = draft.whenDraft?.value ?? 'before';
  if (
    draft.onDraft &&
    when === 'after' &&
    !CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT[draft.onDraft.value.event]
  )
    return refuse({
      source,
      line: draft.whenDraft?.line ?? draft.sourceLine,
      what: `a ${draft.onDraft.value.event} line has no after moment`,
      fix: 'drop `when: after`',
    });
  const on: MechLineMoment | null = draft.onDraft
    ? { ...draft.onDraft.value, when }
    : null;

  // a drop line names why, and runs naught
  if (fields.drop && !fields.why)
    return at(
      `line \`${draft.name}\` is a drop line and names no \`why:\``,
      'why: <the reason this stock hook is dropped>',
    );
  if (fields.drop && (fields.fits || fields.deny))
    return at(
      `line \`${draft.name}\` is a drop line and has \`${fields.deny ? 'deny' : 'fits'}:\`, yet a drop runs naught`,
      `drop \`${fields.deny ? 'deny' : 'fits'}:\``,
    );
  if (fields.fits && fields.deny)
    return at(
      `line \`${draft.name}\` has both \`fits:\` and \`deny:\`, yet a deny never runs its hook`,
      'keep one',
    );

  // a part names a parent of this file, and is run by it
  if (fields.parent) {
    if (fields.parent === draft.name)
      return at(
        `line \`${draft.name}\` names itself as its parent (\`in:\`)`,
        'in: <another line of this file>',
      );
    if (!input.names.has(fields.parent))
      return at(
        `line \`${draft.name}\` names \`in: ${fields.parent}\`, and no line of this file has that name`,
        'in: <a line of this file>',
      );
    if (fields.run || on || fields.fits || fields.deny)
      return at(
        `line \`${draft.name}\` is an \`in:\` line, so its parent runs it`,
        'drop its `run:`, `on:`, `fits:` and `deny:`',
      );
  }

  // a deny blocks every call its matcher fits, so it names one
  if (fields.deny && (!on || on.matcher === '*'))
    return at(
      `line \`${draft.name}\` has \`deny:\` and its \`on:\` names no matcher`,
      'on: onTool <the tool it denies, e.g. EnterPlanMode>',
    );

  // a fits regex must compile
  if (fields.fits) {
    const compiles = (() => {
      try {
        return new RegExp(fields.fits).source.length > 0;
      } catch (error) {
        if (error instanceof SyntaxError) return false;
        throw error;
      }
    })();
    if (!compiles)
      return at(
        `line \`${draft.name}\` has a \`fits:\` regex that does not compile`,
        'fix the regex',
      );
  }

  // a cron names its timer; a daemon names its unit or its loop
  if (draft.kind === 'cron' && !fields.timer && !fields.drop)
    return at(
      `cron line \`${draft.name}\` names no \`timer:\``,
      'timer: <the timer that runs it>',
    );
  if (draft.kind === 'daemon' && !fields.unit && !fields.run && !fields.drop)
    return at(
      `daemon line \`${draft.name}\` names no \`unit:\` and no \`run:\``,
      'unit: <its systemd user unit>, or run: <the file of its loop>',
    );

  return new MechLine({
    name: draft.name,
    kind: draft.kind,
    sourceLine: draft.sourceLine,
    on,
    ...fields,
  });
};

/**
 * .what = parses one role's mech.yml into a MechFile
 * .why = one parser for every reader; each refusal names `file:line`, what was found, and the fix
 *
 * .note = the file's shape: `breach` and `max.*` at the root, then the sections
 *   `hook:` `cron:` `daemon:` `skill:`, each names its lines, each line its keys
 * .note = `on:` names rhachet's brain events (`on: onTool Write`); claude's names
 *   are refused with the rhachet form; `when: after` names the after moment
 * .note = `fits:` is the payload regex key; `onTool:` is refused with the fix
 * .note = a `fits:` regex is checked as a js regex; the dispatcher tests it as a
 *   posix ere, and names a regex it cannot compile at the call
 */
export const asMechFileOfYamlText = (input: {
  path: string;
  text: string;
}): MechFile => {
  const source: MechParseSource = {
    path: input.path,
    lines: input.text.split('\n'),
    counter: new LineCounter(),
  };

  // a tab indent: the yaml reader would name it obscurely
  const tabLine = source.lines.findIndex((line) => line.startsWith('\t'));
  if (tabLine >= 0)
    return refuse({
      source,
      line: tabLine + 1,
      what: 'a tab indent',
      fix: 'indent by two spaces per level',
    });

  // the yaml itself
  const doc = parseDocument(input.text, {
    lineCounter: source.counter,
    uniqueKeys: true,
  });
  const fault = doc.errors[0];
  if (fault)
    return refuse({
      source,
      line: fault.linePos?.[0].line ?? 1,
      what:
        fault.code === 'DUPLICATE_KEY'
          ? 'a key is named twice'
          : 'the file is no valid yaml',
      fix:
        fault.code === 'DUPLICATE_KEY'
          ? 'name each line once, each key once per line'
          : (fault.message.split('\n')[0] ?? 'fix the yaml'),
    });
  if (doc.contents === null)
    return new MechFile({ path: input.path, maxHooks: null, lines: [] });
  if (!isMap(doc.contents))
    return refuse({
      source,
      line: 1,
      what: 'the root names no keys',
      fix: 'the root has breach, max.hooks, max.hooks.why, and the sections hook: cron: daemon: skill:',
    });

  // the root
  // .note = deliberate mutation: one walk over the root keys fills four locals, `breach`,
  //   `maxHooksCount`, `maxHooksWhy`, and the `sectionPairs` list; the root breach may come after a
  //   section, so each fills as the walk reads
  let breach = BREACH_DEFAULT;
  let maxHooksCount: number | null = null;
  let maxHooksWhy: string | null = null;
  const sectionPairs: Array<{ kind: MechLineKind; pair: Pair }> = [];
  for (const pair of doc.contents.items) {
    const key = keyOf(pair);
    const line = lineOf({ source, node: pair.key });
    const section = SECTIONS.find((kind) => kind === key);
    if (section) {
      sectionPairs.push({ kind: section, pair });
      continue;
    }
    if (key === 'breach') {
      breach = asBreach({
        source,
        line,
        value: pair.value,
        fallback: BREACH_DEFAULT,
      });
      continue;
    }
    if (key === 'max.hooks') {
      maxHooksCount = asWholeNumber({ source, line, key, value: pair.value });
      continue;
    }
    if (key === 'max.hooks.why') {
      maxHooksWhy = asText(pair.value);
      continue;
    }
    if (key === 'per.tool' || key === 'tools')
      return refuse({
        source,
        line,
        what: `\`${key}:\` is the old tool.yml shape`,
        fix: 'move each line under the section of its kind: hook:, cron:, daemon:, or skill:',
      });
    return refuse({
      source,
      line,
      what: `unknown root key \`${key}\``,
      fix: 'the root has breach, max.hooks, max.hooks.why, and the sections hook: cron: daemon: skill:',
    });
  }

  // the lines, section by section, in file order
  // .note = deliberate mutation: the `drafts` list fills as each line is read, since a twin name
  //   is judged against the drafts read so far, and the first twin refuses
  // .note = deliberate mutation: `refusals` gathers each line's refusal, so one run names them all
  const drafts: MechLineDraft[] = [];
  const refusals: MechParseRefusal[] = [];
  for (const { kind, pair } of sectionPairs) {
    if (pair.value === null || (isScalar(pair.value) && !asText(pair.value)))
      continue;
    if (!isMap(pair.value))
      return refuse({
        source,
        line: lineOf({ source, node: pair.key }),
        what: `\`${kind}:\` names lines, each with its keys`,
        fix: `${kind}: / <name>: / <keys>`,
      });
    for (const linePair of pair.value.items) {
      const draft = asRefusalCollected({
        refusals,
        run: () => asMechLineDraft({ source, kind, pair: linePair, breach }),
      });
      if (!draft) continue;
      const twin = drafts.find((other) => other.name === draft.name);
      if (twin)
        return refuse({
          source,
          line: draft.sourceLine,
          what: `line \`${draft.name}\` is named twice (also at line ${twin.sourceLine})`,
          fix: 'name each line once',
        });
      drafts.push(draft);
    }
  }
  const names = new Set(drafts.map((draft) => draft.name));
  const lines = drafts.flatMap((draft) => {
    const line = asRefusalCollected({
      refusals,
      run: () => asMechLineOfDraft({ source, draft, names }),
    });
    return line ? [line] : [];
  });
  assertNoMechParseRefusals({ scope: input.path, refusals });

  return new MechFile({
    path: input.path,
    maxHooks:
      maxHooksCount === null
        ? null
        : { count: maxHooksCount, why: maxHooksWhy },
    lines,
  });
};
