// What the Solar Glass theme (theme-solar.css, scoped to the default theme) promises. Upstream's own tests assume the
// stock default look and are skipped in solar-ci.yml where this theme contradicts them (see the list there); these
// check the theme instead, so a merge that breaks it shows up.
const { test, expect } = require('@playwright/test');

async function show(page, widgets, shortcuts = []) {
  await page.goto('/panel/style.css');
  await page.evaluate(([widgets, shortcuts]) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, shortcuts,
      display: { idleReturnSec: 0, showSeconds: false }, pages: [{ id: 'solar', title: 'Solar', widgets }] }));
  }, [widgets, shortcuts]);
  await page.goto('/panel/');
  await expect(page.locator('.w').first()).toBeVisible();
}
const css = (locator, key) => locator.evaluate((node, key) => getComputedStyle(node)[key], key);

test('the page is the blue-to-peach sky and the clock is yellow Rubik', async ({ page }) => {
  await show(page, [{ id: 'clk', type: 'clock', x: 0, y: 0, w: 6, h: 4, options: {} }]);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'default');
  expect(await css(page.locator('body'), 'backgroundImage')).toContain('linear-gradient');
  const clock = page.locator('.w-clock .clock');
  await expect.poll(() => css(clock, 'fontFamily')).toContain('PB Rubik');
  expect(await css(clock, 'color')).toBe('rgb(252, 216, 130)');
  // the font file really loaded, not just named
  expect(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('800 20px "PB Rubik"'); })).toBe(true);
});

test('stat cards are frosted glass with a blur and a light rim', async ({ page }) => {
  await show(page, [{ id: 'cpu', type: 'stat', x: 0, y: 0, w: 4, h: 3, options: { metric: 'cpu' } }]);
  const card = page.locator('.w-stat');
  expect(await css(card, 'backdropFilter')).toContain('blur(24px)');
  expect(await css(card, 'backgroundImage')).toContain('linear-gradient');
  expect(await css(card, 'boxShadow')).toContain('inset');
  expect(await css(card, 'color')).toBe('rgb(255, 255, 255)');
});

test('the checklist is a white card with dark text', async ({ page }) => {
  await show(page, [{ id: 'cl', type: 'checklist', x: 0, y: 0, w: 6, h: 6, options: { title: 'Inbox', items: ['Milk', 'Eggs'], daily: false } }]);
  const card = page.locator('.w-checklist');
  expect(await css(card, 'backgroundColor')).toBe('rgb(255, 255, 255)');
  const text = await css(page.locator('.w-checklist .cl-t').first(), 'color');
  const [r, g, b] = text.match(/\d+/g).map(Number);
  expect(r + g + b).toBeLessThan(300); // dark, readable on white
  expect(await css(card.locator('.w-title'), 'textTransform')).toBe('none');
});

test('quotas, processes and shortcuts sit in the same glass box as every other widget', async ({ page }) => {
  await show(page, [{ id: 'procs', type: 'processes', x: 0, y: 0, w: 6, h: 6, options: {} }]);
  const card = page.locator('.w-processes');
  expect(await css(card, 'backdropFilter')).toContain('blur(24px)');
  expect(await css(card, 'borderTopWidth')).toBe('1px');
  expect(await css(card, 'boxShadow')).toContain('inset');
});

test('shortcut keys are glass tiles with no border, and blue only when switched on', async ({ page }) => {
  const shortcuts = [{ id: 'k', label: 'Mute', icon: '🎚️', color: '#ef4444', toggle: true, cmd: 'builtin:keys' }];
  await show(page, [{ id: 'sc', type: 'shortcuts', x: 0, y: 0, w: 6, h: 3, options: { ids: ['k'], columns: 2 } }], shortcuts);
  const key = page.locator('.w-shortcuts .key').first();
  await expect(key).toBeVisible();
  expect(await css(key, 'backgroundImage')).toContain('linear-gradient');
  expect(await css(key, 'color')).toBe('rgb(255, 255, 255)');
  expect(await css(key, 'borderTopWidth')).toBe('0px');
  await key.evaluate((e) => e.classList.add('on'));
  await expect.poll(() => key.evaluate((e) => { const c = getComputedStyle(e, '::after'); return c.backgroundColor + ' ' + c.opacity; })).toBe('rgb(71, 114, 250) 1');
});

test('an emoji the panel has no line icon for is drawn as a Lucide icon; other text stays', async ({ page }) => {
  const shortcuts = [
    { id: 'a', label: 'Pic', icon: '📸', color: '#6b7280', cmd: 'builtin:keys' },
    { id: 'c', label: 'Term', icon: '🐚', color: '#6b7280', cmd: 'builtin:keys' },
    { id: 'd', label: 'Notion', icon: 'notion', color: '#6b7280', cmd: 'builtin:keys' },
    { id: 'b', label: 'Odd', icon: 'zzz', color: '#6b7280', cmd: 'builtin:keys' },
  ];
  await show(page, [{ id: 'sc', type: 'shortcuts', x: 0, y: 0, w: 6, h: 3, options: { ids: ['a', 'c', 'd', 'b'], columns: 4 } }], shortcuts);
  await expect(page.locator('.w-shortcuts .key').first().locator('svg.ico[viewBox="0 0 24 24"]')).toBeVisible();
  await expect(page.locator('.w-shortcuts .key').nth(1).locator('svg.ico[viewBox="0 0 24 24"]')).toBeVisible();
  await expect(page.locator('.w-shortcuts .key').nth(2).locator('svg.ico[fill="currentColor"]')).toBeVisible(); // a brand mark: a filled shape
  const odd = page.locator('.w-shortcuts .key').nth(3).locator('.k-icon');
  await expect(odd).toHaveText('zzz');
  await expect(odd).toBeVisible();
});

test('the theme follows the font-size setting', async ({ page }) => {
  await show(page, [{ id: 'cl', type: 'checklist', x: 0, y: 0, w: 6, h: 6, options: { title: 'Inbox', items: ['Milk'], daily: false } }]);
  const base = parseFloat(await css(page.locator('.w-checklist .w-title'), 'fontSize'));
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem('pb-demo-config'));
    c.display.appearance = { fontScale: 150 };
    localStorage.setItem('pb-demo-config', JSON.stringify(c));
  });
  await page.goto('/panel/');
  await expect.poll(async () => parseFloat(await css(page.locator('.w-checklist .w-title'), 'fontSize'))).toBeCloseTo(base * 1.5, 0);
});

test.describe('the sky follows the sun (theme-solar.js)', () => {
  test.use({ timezoneId: 'Asia/Kolkata' });
  const brightness = (css) => { const m = css.match(/rgba\((\d+),(\d+),(\d+)/); return +m[1] + +m[2] + +m[3]; };
  const sky = async (page, iso) => {
    await page.clock.setFixedTime(new Date(iso));
    await show(page, [{ id: 'clk', type: 'clock', x: 0, y: 0, w: 6, h: 4, options: {} }]);
    return page.evaluate(() => document.documentElement.style.getPropertyValue('--sky'));
  };

  test('night is dark, midday is blue, dusk runs from indigo to orange', async ({ page }) => {
    const night = await sky(page, '2026-12-06T20:00:00Z'); // 01:30 in Pune
    const noon = await sky(page, '2026-12-06T06:30:00Z');  // 12:00
    const dusk = await sky(page, '2026-12-06T12:05:00Z');  // 17:35
    expect(night).toContain('linear-gradient(180deg,');
    expect(brightness(night.split(',').slice(1, 4).join(','))).toBeLessThan(120);
    const top = noon.match(/rgba\((\d+),(\d+),(\d+)/).slice(1).map(Number);
    expect(top[2]).toBeGreaterThan(top[0] + 60); // blue, not red
    const stops = [...dusk.matchAll(/rgba\((\d+),(\d+),(\d+),1\) (\d+)%/g)];
    expect(stops.length).toBe(11);
    const first = stops[0].slice(1, 4).map(Number), last = stops[10].slice(1, 4).map(Number);
    expect(last[0]).toBeGreaterThan(first[0] + 120); // the horizon is orange, the zenith is not
    expect(last[2]).toBeLessThan(last[0] - 100);
  });

  test('the sky is a real gradient on the page and the glass cards tint with it', async ({ page }) => {
    await sky(page, '2026-12-06T12:05:00Z');
    expect(await css(page.locator('body'), 'backgroundImage')).toContain('linear-gradient');
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--glass-a'))).toMatch(/^rgba\(\d+,\d+,\d+,0\.34\)$/);
  });
});

test('a small shortcuts widget shows icons only, a big one keeps the names', async ({ page }) => {
  const shortcuts = [{ id: 'k', label: 'Mute', icon: '🎚️', color: '#ef4444', cmd: 'builtin:keys' }];
  await show(page, [{ id: 'sc', type: 'shortcuts', x: 0, y: 0, w: 4, h: 1, options: { ids: ['k'], columns: 1 } }], shortcuts);
  const label = page.locator('.w-shortcuts .k-label').first();
  expect(await label.evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
  expect(await page.locator('.w-shortcuts .key').first().innerText()).toContain('Mute'); // still there for screen readers
  await show(page, [{ id: 'sc', type: 'shortcuts', x: 0, y: 0, w: 8, h: 4, options: { ids: ['k'], columns: 1 } }], shortcuts);
  expect(await page.locator('.w-shortcuts .k-label').first().evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(20);
});
