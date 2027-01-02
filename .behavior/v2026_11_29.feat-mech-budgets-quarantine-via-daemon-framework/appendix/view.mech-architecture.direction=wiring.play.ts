import type { Page } from 'playwright';

/**
 * .what = open the wires page in a play-owned tab, assert its parts, shoot each section
 * .why = proves the page renders every required node; fails loud on a gap
 */
export const action = async ({ page }: { page: Page }) => {
  const dir =
    '/home/camper/git/ehmpathy/_worktrees/rhachet.beav.feat-mech-budgets-quarantine-via-daemon-framework/.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/appendix';
  const base = `${dir}/view.mech-architecture.direction=wiring`;

  // open a tab the play owns; the human's tab stays untouched
  const tab = await page.context().newPage();
  await tab.setViewportSize({ width: 1320, height: 900 });
  await tab.goto(`file://${base}.html`);
  await tab.waitForSelector('#wires svg');

  // assert the required parts
  const counts = (await tab.evaluate(`({
    nodes: document.querySelectorAll('.node').length,
    focusable: document.querySelectorAll('.node[tabindex="0"]').length,
    sourced: document.querySelectorAll('.node[data-src]').length,
    sections: ['#wires', '#lifetimes', '#table'].filter((s) => document.querySelector(s)).length,
    entries: document.querySelectorAll('#table tbody tr').length,
  })`)) as Record<string, number>;
  const expected: Record<string, number> = { nodes: 13, focusable: 13, sourced: 13, sections: 3, entries: 13 };
  const gaps = Object.keys(expected).filter((k) => counts[k] !== expected[k]);
  if (gaps.length) throw new Error(`assert failed: ${JSON.stringify({ counts, expected })}`);

  // every line of text stays inside its box
  const spills = (await tab.evaluate(`(() => {
    const out = [];
    for (const g of document.querySelectorAll('.node')) {
      const box = g.querySelector('rect').getBBox();
      for (const t of g.querySelectorAll('text')) {
        const r = t.getBBox();
        if (r.x + r.width > box.x + box.width - 4 || r.y + r.height > box.y + box.height) out.push(t.textContent);
      }
    }
    return out;
  })()`)) as string[];
  if (spills.length) throw new Error(`text past its box: ${JSON.stringify(spills)}`);

  // hover a node; the panel must show its source
  await tab.hover('.node[data-name="a socket unit, one per tree sock"]');
  const panel = (await tab.textContent('#panel')) ?? '';
  if (!panel.includes('catalog.of=mech.kind=sock.md')) throw new Error(`hover panel lacks source: ${panel}`);

  // shoot each section, full width; the wires figure whole; the mouse off every box
  await tab.mouse.move(0, 0);
  const sections = ['#wires', '#lifetimes', '#table'];
  for (const [i, sel] of sections.entries()) {
    await tab.evaluate(`document.querySelector('${sel}').scrollIntoView({ behavior: 'instant', block: 'start' })`);
    await tab.screenshot({ path: `${base}.shot.${i + 1}.png` });
  }
  await tab.locator('#wires figure').screenshot({ path: `${base}.shot.5.png` });

  // focus a node via keyboard; the focus stroke and panel must show
  await tab.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' })`);
  await tab.keyboard.press('Tab');
  await tab.keyboard.press('Tab');
  const focused = (await tab.evaluate(`document.activeElement?.dataset?.name ?? ''`)) as string;
  if (!focused) throw new Error('keyboard focus did not reach a node');
  await tab.locator('#wires figure').screenshot({ path: `${base}.shot.6.png` });

  // narrow viewport: responsive check
  await tab.setViewportSize({ width: 420, height: 900 });
  await tab.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' })`);
  await tab.screenshot({ path: `${base}.shot.4.png` });

  return { assert: 'passed', counts, panel };
};
