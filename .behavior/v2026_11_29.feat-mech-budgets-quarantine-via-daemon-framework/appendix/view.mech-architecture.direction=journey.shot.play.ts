/**
 * .what = saves screenshots of the journey view, at desk and phone widths
 * .why = render-and-look: each shot is read and critiqued before the view is called done
 * .note = opens its own tab and sizes only that tab; no viewport a human reads is touched
 */
import * as path from 'node:path';

const DIR = __dirname;
const HTML = path.join(DIR, 'view.mech-architecture.direction=journey.html');
const shotPath = (n: number) =>
  path.join(DIR, `view.mech-architecture.direction=journey.shot.${n}.png`);

export const action = async ({ page }: { page: any }) => {
  // open a tab this play owns, at a desk width
  const tab = await page.context().newPage();
  await tab.setViewportSize({ width: 1440, height: 1000 });
  await tab.goto(`file://${HTML}`);
  await tab.waitForSelector('section[data-trace="debounce"]', { state: 'visible' });

  // one shot per trace, plus the head
  const shots: string[] = [];
  await tab.screenshot({ path: shotPath(1) });
  shots.push(shotPath(1));
  const traces = ['github', 'poison', 'cron', 'debounce'];
  for (const [i, trace] of traces.entries()) {
    const sec = tab.locator(`section[data-trace="${trace}"]`);
    await sec.scrollIntoViewIfNeeded();
    await sec.screenshot({ path: shotPath(i + 2) });
    shots.push(shotPath(i + 2));
  }

  // a focused span shows its source; the mouse sits off every span, so only one source shows
  await tab.mouse.move(0, 0);
  await tab.locator('section[data-trace="github"] .s[data-src]').nth(3).focus();
  await tab.locator('section[data-trace="github"]').screenshot({ path: shotPath(6) });
  shots.push(shotPath(6));

  // phone width, with no span in focus
  await tab.evaluate(`document.activeElement?.blur()`);
  await tab.setViewportSize({ width: 390, height: 900 });
  await tab.locator('section[data-trace="github"]').screenshot({ path: shotPath(7) });
  shots.push(shotPath(7));

  await tab.close();
  return { shots };
};
