/**
 * .what = one line of a brain-cli transcript, as claude writes it, with no newline at its end
 * .why = the intake capture reads transcript lines; its tests seed each kind of user record a transcript
 *   contains, from the unit and the integration grain alike
 *
 * .note = `human` is a typed prompt; `tool-result` is a tool's reply; `reminder` is a prompt that carries
 *   only a system reminder; `meta` is a record claude marks `isMeta`; `assistant` is the brain's reply
 */
export const genSampleCloneTranscriptLine = (input: {
  kind: 'human' | 'tool-result' | 'reminder' | 'meta' | 'assistant';
  text?: string;
  at?: string;
}): string => {
  const timestamp = input.at ?? '2026-12-05T14:02:11.204Z';
  const record = {
    human: {
      type: 'user',
      timestamp,
      sessionId: 'sess-1',
      message: {
        role: 'user',
        content: input.text ?? 'ship it once ci is green',
      },
    },
    'tool-result': {
      type: 'user',
      timestamp,
      sessionId: 'sess-1',
      message: {
        role: 'user',
        content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }],
      },
    },
    reminder: {
      type: 'user',
      timestamp,
      sessionId: 'sess-1',
      message: {
        role: 'user',
        content:
          '<system-reminder>a note the brain-cli wrote</system-reminder>',
      },
    },
    meta: {
      type: 'user',
      isMeta: true,
      timestamp,
      sessionId: 'sess-1',
      message: { role: 'user', content: 'hook context' },
    },
    assistant: {
      type: 'assistant',
      timestamp,
      sessionId: 'sess-1',
      message: { role: 'assistant', content: [{ type: 'text', text: 'done' }] },
    },
  }[input.kind];
  return JSON.stringify(record);
};
