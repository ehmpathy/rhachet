/**
 * .what = one replacement of an Edit or a MultiEdit, as the tool receives it
 */
interface BootBudgetEdit {
  old_string?: unknown;
  new_string?: unknown;
  replace_all?: unknown;
}

/**
 * .what = the file text a tool call would leave on disk, or null where the call cannot apply
 * .why = the write-time budget check measures the boot the write would leave, so it needs those bytes
 *        before the write lands. Write sets the text; Edit and MultiEdit replace within the text
 *        on disk as the tool does (the first match, or every match under replace_all)
 *
 * .note = an edit whose old text is absent fails in the tool itself, so it moves naught: null
 */
export const asBootBudgetWriteProposed = (input: {
  tool: string;
  toolInput: {
    content?: unknown;
    edits?: unknown;
  } & BootBudgetEdit;
  current: string | null;
}): string | null => {
  const { tool, toolInput, current } = input;
  if (tool === 'Write')
    return typeof toolInput.content === 'string' ? toolInput.content : null;
  if (current === null) return null;
  if (tool === 'Edit') return asTextEdited({ text: current, edit: toolInput });
  if (tool !== 'MultiEdit' || !Array.isArray(toolInput.edits)) return null;
  return toolInput.edits.reduce<string | null>(
    (text, edit: BootBudgetEdit) =>
      text === null ? null : asTextEdited({ text, edit }),
    current,
  );
};

/**
 * .what = one replacement applied to a text, or null where its old text is absent
 * .note = the replacement is passed as a function, so a `$&` in it stays literal, as the tool
 *   writes it
 */
const asTextEdited = (input: {
  text: string;
  edit: BootBudgetEdit;
}): string | null => {
  const old =
    typeof input.edit.old_string === 'string' ? input.edit.old_string : '';
  const replacement =
    typeof input.edit.new_string === 'string' ? input.edit.new_string : '';
  if (!old || !input.text.includes(old)) return null;
  if (input.edit.replace_all === true)
    return input.text.split(old).join(replacement);
  return input.text.replace(old, () => replacement);
};
