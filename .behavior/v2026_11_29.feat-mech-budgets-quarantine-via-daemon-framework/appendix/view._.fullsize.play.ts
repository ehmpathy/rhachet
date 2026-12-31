/**
 * .what = renders each view as desk-width images, at twice the pixel density
 * .why = a human reads the views as images, so the text must stay sharp when zoomed
 * .note = chromium cannot paint past 16384 px, so a view taller than that is one image per section
 * .note = opens its own tab, so no tab a human reads is touched
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

const DIR = __dirname;
const OUT = path.join(DIR, 'fullsize');
const WIDTH = 1400;
const DENSITY = 2;
const PIXELS_MAX = 16384;
const VIEWS = [
  'view.mech-architecture.direction=layers',
  'view.mech-architecture.direction=journey',
  'view.mech-architecture.direction=wiring',
  'view.mech-usecases.direction=timeline',
];

export const action = async ({ page }: { page: any }) => {
  fs.mkdirSync(OUT, { recursive: true });
  const tab = await page.context().newPage();
  const cdp = await page.context().newCDPSession(tab);
  await tab.emulateMedia({ colorScheme: 'light' });
  const images: string[] = [];

  // paints one region of the page into one file
  const shoot = async (name: string, top: number, height: number) => {
    if (height * DENSITY > PIXELS_MAX)
      throw new Error(`${name} is ${height * DENSITY}px tall, past ${PIXELS_MAX}`);
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: top, width: WIDTH, height, scale: 1 },
    });
    fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
    images.push(`${name}.png ${WIDTH * DENSITY}x${height * DENSITY}`);
  };

  for (const view of VIEWS) {
    await tab.setViewportSize({ width: WIDTH, height: 1000 });
    await tab.goto(`file://${path.join(DIR, `${view}.html`)}`);
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: WIDTH,
      height: 1000,
      deviceScaleFactor: DENSITY,
      mobile: false,
    });
    // ignore the pointer: a shared display has a real mouse, whose hover opens a tooltip over the view
    await tab.addStyleTag({
      content: '* { scrollbar-width: none !important; pointer-events: none !important; }',
    });
    await tab.mouse.move(0, 0);

    // read the page height, and where each section starts
    const layout = (await tab.evaluate(`({
      height: Math.ceil(document.documentElement.scrollHeight),
      sections: Array.from(document.querySelectorAll('section[id]'), (el) => ({
        id: el.id,
        top: Math.floor(el.getBoundingClientRect().top + window.scrollY),
      })),
    })`)) as { height: number; sections: { id: string; top: number }[] };

    // a view that fits is one image
    if (layout.height * DENSITY <= PIXELS_MAX) {
      await shoot(view, 0, layout.height);
      continue;
    }

    // a taller one is cut where each section starts; the first image keeps the page's title
    for (const [i, section] of layout.sections.entries()) {
      const top = i === 0 ? 0 : section.top - 16;
      const end = layout.sections[i + 1] ? layout.sections[i + 1]!.top - 16 : layout.height;
      await shoot(`${view}.${i + 1}.${section.id}`, top, end - top);
    }
  }

  await tab.close();
  return { images };
};
