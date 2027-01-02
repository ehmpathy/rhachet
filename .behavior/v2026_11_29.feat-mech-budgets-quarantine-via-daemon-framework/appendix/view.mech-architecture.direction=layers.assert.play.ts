import type { Page } from 'playwright';

const DIR =
  '/home/camper/git/ehmpathy/_worktrees/rhachet.beav.feat-mech-budgets-quarantine-via-daemon-framework/.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/appendix';
const URL = `file://${DIR}/view.mech-architecture.direction=layers.html`;
const LAYERS = ['author', 'render', 'install', 'wake', 'run', 'record'];
const KINDS = ['skill', 'hook', 'cron', 'sock', 'keeper'];

/**
 * .what = assert each of the 6 layers covers each of the 5 kinds exactly once, and each cell cites a source
 * .why = a gap or a double cell would draw a fact the sources lack; fail loud on it
 */
export const action = async ({ page }: { page: Page }) => {
  // open a tab this play owns
  const tab = await page.context().newPage();
  await tab.goto(URL);
  await tab.waitForSelector('#grid .cell');

  // read every cell, stage, and head
  const cells = await tab.$$eval('#grid .cell', (els) =>
    Array.from(els, (el) => ({
      layer: (el as HTMLElement).dataset.layer ?? '',
      kinds: ((el as HTMLElement).dataset.kinds ?? '').split(' ').filter(Boolean),
      src: (el as HTMLElement).dataset.src ?? '',
      ids: (el as HTMLElement).dataset.ids ?? '',
      tabindex: el.getAttribute('tabindex'),
    })),
  );
  const stages = await tab.$$eval('#grid .stage', (els) => Array.from(els, (el) => (el as HTMLElement).dataset.stage));
  const heads = await tab.$$eval('#grid .head', (els) => Array.from(els, (el) => (el as HTMLElement).dataset.kind));
  await tab.close();

  // tally coverage per layer and kind
  const faults: string[] = [];
  if (JSON.stringify(stages) !== JSON.stringify(LAYERS)) faults.push(`stages ${JSON.stringify(stages)}`);
  if (JSON.stringify(heads) !== JSON.stringify(KINDS)) faults.push(`heads ${JSON.stringify(heads)}`);
  for (const layer of LAYERS)
    for (const kind of KINDS) {
      const hits = cells.filter((c) => c.layer === layer && c.kinds.includes(kind)).length;
      if (hits !== 1) faults.push(`${layer} x ${kind}: ${hits} cells`);
    }
  for (const c of cells) {
    if (!LAYERS.includes(c.layer)) faults.push(`unknown layer ${c.layer}`);
    if (!c.src || !c.ids) faults.push(`${c.layer} ${c.kinds.join(',')}: no source or ids`);
    if (c.tabindex !== '0') faults.push(`${c.layer} ${c.kinds.join(',')}: not focusable`);
  }

  // fail loud
  if (faults.length) throw new Error(`layers view assert failed:\n${faults.join('\n')}`);
  return { ok: true, layers: LAYERS.length, kinds: KINDS.length, coverage: LAYERS.length * KINDS.length, cells: cells.length };
};
