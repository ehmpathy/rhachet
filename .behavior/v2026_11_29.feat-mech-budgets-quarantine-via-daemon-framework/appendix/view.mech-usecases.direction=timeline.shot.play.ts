/**
 * .what = asserts the timeline view has every use case, then shoots each one
 * .why = render-and-look: each shot is read and critiqued before the view is called done
 * .note = opens its own tab and sizes only that tab; no viewport a human reads is touched
 */
import * as path from 'node:path';

const DIR = __dirname;
const HTML = path.join(DIR, 'view.mech-usecases.direction=timeline.html');
const shotPath = (n: number) =>
  path.join(DIR, `view.mech-usecases.direction=timeline.shot.${n}.png`);
const SECTIONS = ['frame', 'sock', 'quiet', 'day', 'triage'];

export const action = async ({ page }: { page: any }) => {
  // open a tab this play owns, at a desk width
  const tab = await page.context().newPage();
  await tab.emulateMedia({ colorScheme: 'light' });
  await tab.setViewportSize({ width: 1360, height: 1000 });
  await tab.goto(`file://${HTML}`);
  await tab.waitForSelector('#triage');

  // no scrollbar anywhere: a shot hides each one, so the layout shifts mid-shot and the shot loses its edge
  await tab.addStyleTag({ content: '* { scrollbar-width: none !important; }' });

  // every step names its source, and no box spills
  const faults = (await tab.evaluate(`(() => {
    const out = [];
    for (const id of ${JSON.stringify(SECTIONS)}) if (!document.getElementById(id)) out.push('absent section ' + id);
    for (const s of document.querySelectorAll('.step')) if (!s.dataset.src) out.push('no source: ' + s.textContent.trim().slice(0, 50));
    for (const e of document.querySelectorAll('.card, .panel, pre.code, .meter')) if (e.scrollWidth > e.clientWidth + 1) out.push('spill: ' + e.textContent.trim().slice(0, 50));
    return out;
  })()`)) as string[];
  if (faults.length) throw new Error(`timeline view assert failed:\n- ${faults.join('\n- ')}`);

  // shots 1 to 5: one per section
  const shots: string[] = [];
  for (const [i, id] of SECTIONS.entries()) {
    await tab.locator(`#${id}`).screenshot({ path: shotPath(i + 1) });
    shots.push(shotPath(i + 1));
  }

  // shot 6: the last use case, dark
  await tab.emulateMedia({ colorScheme: 'dark' });
  await tab.locator('#triage').screenshot({ path: shotPath(6) });
  shots.push(shotPath(6));

  // shot 7: the last use case, at phone width; the page never scrolls sideways
  await tab.emulateMedia({ colorScheme: 'light' });
  await tab.setViewportSize({ width: 420, height: 900 });
  await tab.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' })`);
  const overhang = (await tab.evaluate(
    `document.documentElement.scrollWidth - document.documentElement.clientWidth`,
  )) as number;
  if (overhang > 0) throw new Error(`the page is ${overhang}px wider than a phone`);
  await tab.locator('#triage').screenshot({ path: shotPath(7) });
  shots.push(shotPath(7));

  await tab.close();
  return { shots };
};
