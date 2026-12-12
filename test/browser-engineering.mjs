import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {extname, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {studies} from '../engineering/studies.mjs';

const runtime = process.env.SMARTGRID_QA_PLAYWRIGHT;
const {chromium} = await import(runtime ? pathToFileURL(runtime).href : 'playwright');
const browser = await chromium.launch({executablePath: process.env.SMARTGRID_QA_CHROMIUM, args: ['--disable-webgl']});
const target = process.env.SMARTGRID_ENGINEERING_URL;
const origin = new URL(target ?? 'https://smartgridtwin.com');
const evidence = process.env.SMARTGRID_QA_EVIDENCE;
const dist = new URL('../dist/', import.meta.url);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.json': 'application/json', '.xml': 'application/xml'};
const report = {origin: origin.href, requests: target ? 'network' : 'built artifact through browser routing', viewports: [], studies: [], evidenceFiles: []};

async function configure(context, {tagDisabled = false} = {}) {
  await context.route('https://www.googletagmanager.com/**', route => tagDisabled ? route.abort() : route.fulfill({status: 200, contentType: 'text/javascript', body: ''}));
  await context.route('https://static.cloudflareinsights.com/**',route=>route.abort());
  await context.route('**/cdn-cgi/rum*',route=>route.abort());
  if (target) return;
  await context.route(`${origin.origin}/**`, async route => {
    const url = new URL(route.request().url());
    const pathname = url.pathname === '/article' ? '/article.html' : url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname;
    const body = await readFile(new URL(`.${pathname}`, dist)).catch(() => null);
    await route.fulfill(body ? {body, contentType: types[extname(pathname)], status: 200}
      : {status: 404, body: await readFile(new URL('404.html', dist)), contentType: 'text/html'});
  });
}

const runButton = page => page.getByRole('button', {name: 'Jalankan perbandingan'});
const pageUrl = path => new URL(path, origin).href;
const row = (page, metric) => page.locator('#metric-body tr').filter({has: page.getByRole('rowheader', {name: metric, exact: true})});

async function run(page) {
  await runButton(page).click();
  await page.getByRole('heading', {name: 'Hasil perbandingan'}).waitFor();
  assert.match(await page.locator('#study-result-status').textContent(), /selesai/);
}

async function download(page, label) {
  const next = page.waitForEvent('download');
  await page.getByRole('button', {name: label, exact: true}).click();
  const file = await next;
  const path = await file.path();
  if (evidence) {
    const name = file.suggestedFilename();
    await file.saveAs(join(evidence, name));
    report.evidenceFiles.push(name);
  }
  return readFile(path);
}

async function widthOK(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
}

async function checkEv(page) {
  await run(page);
  const peak = row(page, 'Puncak impor');
  const energy = row(page, 'Energi yang diterima EV');
  assert.match(await peak.innerText(), /11,6[\s\S]*Melanggar[\s\S]*4,4[\s\S]*Memenuhi/);
  assert.match(await energy.innerText(), /12 kWh[\s\S]*Memenuhi[\s\S]*12 kWh[\s\S]*Memenuhi/);
  await page.getByText('Lihat data per interval dan aset').click();
  await page.locator('#detail-body tr').first().waitFor();
  assert.equal(await page.locator('#detail-body tr').count(), 192);
  await page.getByText('Lihat data per interval dan aset').click();
}

async function exportRoundTrip(page, context) {
  const csv = (await download(page, 'Ekspor CSV')).toString('utf8');
  assert.equal(csv.trimEnd().split(/\r?\n/).length, 193);
  assert.match(csv, /minute,import_kW,solar_kW,house_kW/);
  const exported = await download(page, 'Ekspor JSON');
  const data = JSON.parse(exported);
  assert.equal(data.alternative.metrics.peak.value, 4.4);
  const clean = await context.newPage();
  try {
    await clean.goto(pageUrl('/studi/ev-baterai/'));
    await clean.locator('#restore-json').setInputFiles({name: 'ev-baterai.json', mimeType: 'application/json', buffer: exported});
    await clean.getByRole('heading', {name: 'Hasil perbandingan'}).waitFor();
    assert.match(await row(clean, 'Puncak impor').innerText(), /4,4/);
    await clean.locator('#restore-json').setInputFiles({name: 'rusak.json', mimeType: 'application/json', buffer: Buffer.from('{}')});
    await clean.getByText('Impor gagal.', {exact: false}).waitFor();
    assert.match(await row(clean, 'Puncak impor').innerText(), /4,4/);
  } finally {
    await clean.close();
  }
  await page.locator('#input-battery').selectOption('1');
  assert.match(await page.locator('#study-result-status').textContent(), /Masukan diubah/);
  assert.ok(await page.getByRole('button', {name: 'Ekspor JSON'}).isDisabled());
  await run(page);
  assert.match(await page.locator('#study-note').textContent(), /Energi akhir baterai kedua pengujian berbeda/);
}

try {
  if (evidence) await mkdir(evidence, {recursive: true});
  if (!target) {
    const delayed = await browser.newContext();
    await configure(delayed);
    let ready;
    const resume = new Promise(resolve => { ready = resolve; });
    await delayed.route('**/engineering/study-*.js', async route => {
      await resume;
      await route.fallback();
    });
    const startup = await delayed.newPage();
    await startup.goto(pageUrl('/studi/ev-baterai/'), {waitUntil: 'commit'});
    await runButton(startup).waitFor();
    assert.ok(await runButton(startup).isDisabled());
    assert.ok(await startup.locator('#restore-json').isDisabled());
    assert.ok(await startup.locator('#study-preset').isDisabled());
    ready();
    await run(startup);
    await delayed.close();
  }
  for (const [name, width, height] of [['desktop', 1360, 900], ['tablet', 768, 1024], ['portrait', 390, 844], ['narrow', 360, 800]]) {
    const context = await browser.newContext({viewport: {width, height}, reducedMotion: 'reduce', acceptDownloads: true});
    await configure(context);
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('pageerror', error => consoleErrors.push(error.message));
    await page.goto(pageUrl('/'));
    await widthOK(page);
    assert.match(await page.locator('.ev-preview figcaption').innerText(), /11,60[\s\S]*4,40/);
    if (evidence && ['desktop', 'portrait'].includes(name)) await page.screenshot({path: join(evidence, `home-${name}.jpg`), quality: 88, fullPage: true});
    await page.getByRole('link', {name: 'Buka studi EV'}).press('Enter');
    assert.equal(new URL(page.url()).pathname, '/studi/ev-baterai/');
    await checkEv(page);
    await widthOK(page);
    if (evidence && ['desktop', 'portrait'].includes(name)) await page.screenshot({path: join(evidence, `ev-${name}.jpg`), quality: 88, fullPage: true});
    if (name === 'desktop') await exportRoundTrip(page, context);
    assert.deepEqual(consoleErrors, []);
    report.viewports.push({name, width, height});
    await context.close();
  }

  const context = await browser.newContext({acceptDownloads: true});
  await configure(context, {tagDisabled: true});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pageUrl('/studi/'));
  for (const study of studies) {
    const link = page.getByRole('link', {name: `Buka studi ${study.shortTitle.replace("Feeder", "Penyulang")}`, exact: true});
    await link.click();
    await run(page);
    assert.equal(new URL(page.url()).pathname, `/studi/${study.id}/`);
    assert.match(await page.locator('link[rel=canonical]').getAttribute('href'), new RegExp(`/studi/${study.id}/$`));
    report.studies.push(study.id);
    if (study.id === 'sambungan-arunika') {
      assert.match(await row(page, 'Pembebanan penyulang maksimum').innerText(), /139,88[\s\S]*F1[\s\S]*96,98/);
      assert.match(await row(page, 'Energi pabrik tidak terlayani').innerText(), /120 MWh/);
      await row(page, 'Pembebanan penyulang maksimum').getByRole('button', {name: 'F1 · 17.00', exact: true}).first().click();
      assert.match(await page.locator('#diagram-summary').textContent(), /139,88/);
      await page.locator('#study-preset').selectOption('1');
      await run(page);
      assert.match(await row(page, 'Pembebanan penyulang maksimum').innerText(), /90,48[\s\S]*Memenuhi/);
      if (evidence) await page.screenshot({path: join(evidence, 'arunika-desktop.jpg'), quality: 88, fullPage: true});
      const out = JSON.parse(await download(page, 'Ekspor JSON'));
      assert.ok(out.alternative.criteria.every(item => item.status === 'pass'));
      await download(page, 'Ekspor CSV');
    }
    if (study.id === 'mikrohidro-debit') assert.match(await row(page, 'Debit tersisa minimum').innerText(), /11 L\/s[\s\S]*20 L\/s/);
    await page.getByRole('link', {name: '← Semua studi'}).click();
  }
  await page.goto(pageUrl('/studi/ev-baterai/'));
  assert.equal(await page.evaluate(() => typeof window.dataLayer), 'undefined');
  await page.getByRole('link', {name: 'Privasi dan analitik'}).click();
  await page.getByRole('checkbox', {name: 'Aktifkan analitik studi'}).check();
  await page.getByText('Analitik studi aktif.', {exact: true}).waitFor();
  await page.goto(pageUrl('/studi/ev-baterai/?test=private-input'));
  await checkEv(page);
  const events = await page.evaluate(() => (window.dataLayer ?? []).filter(item => item[0] === 'event').map(item => [...item].slice(1)));
  if (['smartgridtwin.com', 'www.smartgridtwin.com'].includes(origin.hostname)) {
    assert.deepEqual(events.map(([name]) => name), ['study_open', 'study_comparison']);
    for (const [, properties] of events) assert.deepEqual(properties, {site_language:'id', page_location: pageUrl('/studi/ev-baterai/'), page_referrer: ''});
  }
  assert.deepEqual(errors, []);
  await context.close();

  const noJs = await browser.newContext({javaScriptEnabled: false, viewport: {width: 390, height: 844}});
  await configure(noJs);
  const staticPage = await noJs.newPage();
  await staticPage.goto(pageUrl('/'));
  await staticPage.keyboard.press('Tab');
  assert.ok(await staticPage.locator(':focus').count());
  for (const path of ['/workspace/', '/metodologi/', '/belajar/', '/play/', '/tutorial/', '/microgrid/', '/article', '/panduan-komponen-energi/', '/solar-lab/', '/wind-lab/', '/micro-hydro-lab/']) {
    const response = await staticPage.goto(pageUrl(path));
    assert.ok(response?.ok(), path);
    assert.ok(await staticPage.getByRole('heading', {level: 1}).count() > 0, path);
  }
  assert.equal((await staticPage.goto(pageUrl('/halaman-qa-yang-tidak-ada/'))).status(), 404);
  await noJs.close();
  if (evidence) await writeFile(join(evidence, 'engineering-browser-report.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
