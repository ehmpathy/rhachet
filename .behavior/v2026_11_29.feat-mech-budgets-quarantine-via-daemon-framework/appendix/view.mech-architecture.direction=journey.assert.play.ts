/**
 * .what = asserts the journey view has every trace, lane, and span it owes
 * .why = a render that drops a lane or a source must fail loud, never pass on a look alone
 * .note = opens its own tab, so no viewport a human reads is touched
 */
import * as path from 'node:path';

const HTML = path.join(
  __dirname,
  'view.mech-architecture.direction=journey.html',
);

const LANES_EXPECTED: Record<string, string[]> = {
  github: ['upstream', 'keeper', 'sender', 'os', 'rhx', 'ledger', 'skill'],
  poison: ['skill', 'ledger', 'quarantine'],
  cron: ['os', 'rhx', 'lock', 'skill'],
  debounce: ['hook', 'os', 'tick', 'lock', 'compose'],
};

export const action = async ({ page }: { page: any }) => {
  // open a tab this play owns
  const tab = await page.context().newPage();
  const errors: string[] = [];
  tab.on('console', (msg: any) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  tab.on('pageerror', (err: any) => errors.push(String(err)));
  await tab.goto(`file://${HTML}`);
  await tab.waitForSelector('section[data-trace="debounce"]', { state: 'visible' });

  // read the shape of the page
  const shape = await tab.evaluate(`(() => {
    const out = {};
    for (const sec of document.querySelectorAll('section[data-trace]')) {
      const lanes = [...sec.querySelectorAll('[data-lane]')].map((l) => l.getAttribute('data-lane'));
      const spans = sec.querySelectorAll('.s').length;
      const sourced = sec.querySelectorAll('.s[data-src]').length;
      const focusable = sec.querySelectorAll('.s[data-src][tabindex="0"]').length;
      const gaps = sec.querySelectorAll('.s.gap').length;
      out[sec.getAttribute('data-trace')] = { lanes, spans, sourced, focusable, gaps };
    }
    return out;
  })()`);
  await tab.close();

  // compare to what is owed
  const failures: string[] = [];
  const traces = Object.keys(shape);
  if (traces.length !== 4) failures.push(`traces: expected 4, found ${traces.length}`);
  for (const [trace, lanes] of Object.entries(LANES_EXPECTED)) {
    const found = shape[trace];
    if (!found) {
      failures.push(`trace ${trace}: absent`);
      continue;
    }
    if (found.lanes.join(',') !== lanes.join(','))
      failures.push(`trace ${trace}: lanes expected ${lanes.join(',')}, found ${found.lanes.join(',')}`);
    if (found.sourced === 0) failures.push(`trace ${trace}: no span names its source`);
    if (found.sourced !== found.focusable)
      failures.push(`trace ${trace}: ${found.sourced - found.focusable} sourced spans lack keyboard focus`);
    if (found.spans !== found.sourced + found.gaps)
      failures.push(`trace ${trace}: ${found.spans - found.sourced - found.gaps} spans lack a source`);
  }
  for (const trace of ['github', 'cron'])
    if (!shape[trace] || shape[trace].gaps === 0)
      failures.push(`trace ${trace}: no stretch where no rhachet process lives`);
  if (errors.length) failures.push(`console errors: ${errors.join(' | ')}`);

  // fail loud
  if (failures.length)
    throw new Error(`journey view assert failed:\n- ${failures.join('\n- ')}`);
  return { passed: true, shape };
};
