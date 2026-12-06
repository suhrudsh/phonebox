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

test('stat cards are frosted glass with a blur, a light rim and a 22px radius', async ({ page }) => {
  await show(page, [{ id: 'cpu', type: 'stat', x: 0, y: 0, w: 4, h: 3, options: { metric: 'cpu' } }]);
  const card = page.locator('.w-stat');
  expect(await css(card, 'borderRadius')).toBe('22px');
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

test('widgets upstream draws without a card stay without one', async ({ page }) => {
  await show(page, [{ id: 'procs', type: 'processes', x: 0, y: 0, w: 6, h: 6, options: {} }]);
  const card = page.locator('.w-processes');
  expect(await css(card, 'backgroundColor')).toBe('rgba(0, 0, 0, 0)');
  expect(await css(card, 'borderTopWidth')).toBe('0px');
  expect(await css(card, 'boxShadow')).toBe('none');
});

test('shortcut keys are translucent tiles with a round coloured icon chip', async ({ page }) => {
  const shortcuts = [{ id: 'k', label: 'Mute', icon: '🎚️', color: '#6b7280', cmd: 'builtin:keys' }];
  await show(page, [{ id: 'sc', type: 'shortcuts', x: 0, y: 0, w: 6, h: 3, options: { ids: ['k'], columns: 2 } }], shortcuts);
  const key = page.locator('.w-shortcuts .key').first();
  await expect(key).toBeVisible();
  expect(await css(key, 'borderRadius')).toBe('16px');
  expect(await css(key, 'backgroundImage')).toContain('rgba(255, 255, 255');
  expect(await css(key, 'boxShadow')).toContain('inset');
  const chip = key.locator('.k-icon');
  expect(await css(chip, 'borderRadius')).toBe('50%');
  const box = await chip.boundingBox();
  expect(Math.abs(box.width - box.height)).toBeLessThan(1); // round, not squashed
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
