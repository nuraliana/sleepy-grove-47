// Word Grove variant D — screenshot capture + live-play smoke test.
// Serves game/ on 127.0.0.1:8124, renders the three ?shot= scenes at
// 1280x800 as JPEGs into screenshots/, then plays a real round by keyboard
// to prove the game works end to end. Run: node capture.mjs
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const BASE = 'http://127.0.0.1:8124';
const SHOTS = [
  { name: '1-howto.jpg', query: '?shot=start&seed=1' },
  { name: '2-play.jpg', query: '?shot=play&seed=1' },
  { name: '3-end.jpg', query: '?shot=end&seed=1' },
];

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
const errors = [];
try {
  for (const shot of SHOTS) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${shot.name}: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`${shot.name}: ${String(e)}`));
    await page.goto(BASE + '/' + shot.query, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
    await page.waitForTimeout(300);
    const state = await page.evaluate(() => ({
      screen: window.__grove.screen,
      score: window.__grove.game.score,
      round: window.__grove.game.round,
      words: window.__grove.game.planted.map((w) => w.word),
      rack: window.__grove.game.rack,
    }));
    console.log(shot.name, JSON.stringify(state));
    await page.screenshot({ path: `screenshots/${shot.name}`, type: 'jpeg', quality: 82 });
    await page.close();
  }

  // Live play: start, click the centre cell, type a word from the rack, plant it.
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`live: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`live: ${String(e)}`));
  await page.goto(BASE + '/?seed=7', { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.click('#start-btn');
  await page.waitForTimeout(200);
  const before = await page.evaluate(() => ({ rack: window.__grove.game.rack, round: window.__grove.game.round }));
  console.log('live rack:', JSON.stringify(before));
  // Find a 3-5 letter word the rack can spell that covers the centre: try the
  // autopilot through the page's own modules is not exposed, so brute force a
  // few common words against the visible rack via the game's validator.
  const found = await page.evaluate(async () => {
    const mod = await import('./src/state.js');
    const g = window.__grove.game;
    const words = ['sun', 'run', 'cat', 'dog', 'pen', 'cup', 'map', 'bed', 'hat', 'car', 'fun', 'top', 'net', 'egg', 'art', 'sea', 'tea', 'red', 'box', 'key', 'log', 'mud', 'rib', 'sow', 'apt', 'tar', 'rat', 'bat', 'hen', 'pie', 'oil', 'ice', 'ant', 'bee', 'fox', 'owl', 'pig', 'cow', 'fly', 'sky', 'win', 'lip', 'fig', 'gem', 'jam', 'nut', 'oak', 'zip', 'zoo'];
    for (const w of words) {
      for (let i = 0; i < w.length; i += 1) {
        const check = mod.validatePlacement(g, { row: 5, col: 5 - i, dir: 'H', text: w });
        if (check.ok) return { word: w, row: 5, col: 5 - i, dir: 'H' };
      }
    }
    return null;
  });
  console.log('live word found:', JSON.stringify(found));
  if (found) {
    // Click the anchor cell on the board (cell buttons are in #board order).
    const idx = found.row * 11 + found.col;
    await page.locator('#board .cell').nth(idx).click();
    await page.keyboard.type(found.word);
    await page.waitForTimeout(200);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => ({
      score: window.__grove.game.score,
      round: window.__grove.game.round,
      words: window.__grove.game.planted.map((w) => w.word),
      message: window.__grove.game.message,
    }));
    console.log('live after plant:', JSON.stringify(after));
  }
  // Invalid word feedback: type a non-word and plant.
  await page.locator('#board .cell').nth(0).click();
  await page.keyboard.type('zzz');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const bad = await page.evaluate(() => window.__grove.game.message);
  console.log('live invalid feedback:', JSON.stringify(bad));
  await page.close();
} finally {
  await browser.close();
}
console.log('console errors:', errors.length ? errors : 'NONE');
if (!existsSync('screenshots/1-howto.jpg')) console.log('MISSING screenshots');
