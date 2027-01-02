import type { Page } from 'playwright';

const DIR =
  '/home/camper/git/ehmpathy/_worktrees/rhachet.beav.feat-mech-budgets-quarantine-via-daemon-framework/.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/appendix';
const URL = `file://${DIR}/view.mech-architecture.direction=layers.html`;
const shot = (n: number) => `${DIR}/view.mech-architecture.direction=layers.shot.${n}.png`;

/**
 * .what = shoot the layers view wide, on hover, on focus, and narrow
 * .why = a critique needs a look at each view a reader meets
 */
export const action = async ({ page }: { page: Page }) => {
  // open a tab this play owns, so no human tab is resized
  const tab = await page.context().newPage();
  await tab.setViewportSize({ width: 1360, height: 1000 });
  await tab.goto(URL);
  await tab.waitForSelector('#grid .cell');

  // shot 1: the top, wide, with the mouse off every cell
  await tab.mouse.move(0, 0);
  await tab.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await tab.screenshot({ path: shot(1) });

  // shot 2: the full page, wide
  await tab.screenshot({ path: shot(2), fullPage: true });

  // shot 3: hover on the install cell of sock
  const sockInstall = tab.locator('.cell[data-layer="install"][data-kinds="sock"]');
  await sockInstall.scrollIntoViewIfNeeded();
  await sockInstall.hover();
  await tab.screenshot({ path: shot(3) });

  // shot 4: keyboard focus on the keeper record cell, the last column
  await tab.mouse.move(0, 0);
  const keepRecord = tab.locator('.cell[data-layer="record"][data-kinds="keeper"]');
  await keepRecord.focus();
  await tab.keyboard.press('Shift+Tab');
  await tab.keyboard.press('Tab');
  await keepRecord.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await tab.screenshot({ path: shot(4) });

  // shot 5: narrow, full page
  await tab.setViewportSize({ width: 420, height: 900 });
  await tab.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await tab.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await tab.screenshot({ path: shot(5), fullPage: true });

  await tab.close();
  return { shots: [shot(1), shot(2), shot(3), shot(4), shot(5)] };
};
