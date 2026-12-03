#!/usr/bin/env node
// Opens every page of the site in headless Chromium and checks that it renders
// with no script errors and shows today's data.
//
//   node tools/smoke_test.js
//
// Exit codes: 0 all good, 1 a page is broken (do not publish), 2 no browser
// was found here, so the check could not run.
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const PAGES = ['index.html', 'today.html', 'learn.html', 'company.html', 'glossary.html', 'about.html'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json' };

function loadPlaywright() {
  const tries = ['playwright', 'playwright-core', '/opt/node-tools/node_modules/playwright', '/opt/node-tools/node_modules/playwright-core'];
  for (const t of tries) {
    try { return require(t); } catch (e) { /* try the next one */ }
  }
  return null;
}

function findChrome() {
  const dirs = ['/opt/pw-browsers', path.join(process.env.HOME || '', '.cache/ms-playwright')];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    for (const name of fs.readdirSync(d).filter((n) => /^chromium-\d+$/.test(n)).sort().reverse()) {
      for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
        const p = path.join(d, name, sub);
        if (fs.existsSync(p)) return p;
      }
    }
  }
  for (const p of ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome']) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function todayData() {
  const js = fs.readFileSync(path.join(ROOT, 'data/today.js'), 'utf8');
  const box = { window: {} };
  vm.runInNewContext(js, box);
  return box.window.FCQ_TODAY;
}

(async () => {
  const D = todayData();
  const pw = loadPlaywright();
  if (!pw) {
    console.log('SKIP: Playwright is not installed here, so pages were not opened in a browser.');
    process.exit(2);
  }
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, path.normalize(p));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  let browser;
  try {
    browser = await pw.chromium.launch({ executablePath: findChrome(), args: ['--no-proxy-server'] });
  } catch (e) {
    console.log('SKIP: no Chromium could be started here: ' + String(e.message || e).split('\n')[0]);
    server.close();
    process.exit(2);
  }
  const problems = [];
  const want = {
    'index.html': [D.newsTitle, ...D.news.map((n) => n.title), ...D.indices.items.map((x) => x.value)],
    'today.html': [D.intro, D.quiz.question, ...D.news.map((n) => n.title), ...D.indices.items.map((x) => x.value), ...D.headlines.items.map((h) => h.title), ...D.archive.map((a) => a.title)],
  };
  for (const [w, h] of [[1280, 860], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    for (const pg of PAGES) {
      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push('script error: ' + String(e.message || e).slice(0, 300)));
      page.on('console', (m) => { if (m.type() === 'error') errs.push('console error: ' + m.text().slice(0, 300)); });
      page.on('requestfailed', (r) => { if (r.url().startsWith(base)) errs.push('missing file: ' + r.url().slice(base.length)); });
      await page.goto(base + pg, { waitUntil: 'load' });
      await page.waitForTimeout(800);
      const info = await page.evaluate(() => ({
        top: !!document.getElementById('top'),
        text: document.body.innerText,
        wide: document.documentElement.scrollWidth > window.innerWidth + 1,
      }));
      if (!info.top) errs.push('the page did not render');
      if (info.wide) errs.push('the page is wider than the screen at ' + w + 'px');
      const flat = info.text.replace(/\s+/g, ' ');
      for (const t of want[pg] || []) {
        if (!flat.includes(String(t).replace(/\s+/g, ' '))) errs.push('missing on the page: ' + String(t).slice(0, 60));
      }
      for (const e of errs) problems.push(`${pg} @${w}px: ${e}`);
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
  server.close();
  if (problems.length) {
    console.log('FAIL');
    for (const p of problems) console.log('  - ' + p);
    process.exit(1);
  }
  console.log('OK: ' + PAGES.length + ' pages render with no errors at 1280px and 390px, and show ' + D.editionLabel + ' data.');
})().catch((e) => { console.log('FAIL: ' + (e.stack || e)); process.exit(1); });
