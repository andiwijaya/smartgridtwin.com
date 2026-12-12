import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {arunikaStudy} from '../engineering/arunika.mjs';
import {createEvidence, runStudy} from '../engineering/study.mjs';

const runtime = process.env.SMARTGRID_QA_PLAYWRIGHT;
const {chromium} = await import(runtime ? pathToFileURL(runtime).href : 'playwright');
const browser = await chromium.launch({executablePath: process.env.SMARTGRID_QA_CHROMIUM, args: ['--disable-webgl']});
const live = process.env.SMARTGRID_ENGINEERING_URL;
const origin = new URL(live ?? 'https://smartgridtwin.com');
const evidence = process.env.SMARTGRID_QA_EVIDENCE;
const url = path => new URL(path, origin).href;
const dist = new URL('../dist/', import.meta.url);
const types = {html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', json: 'application/json'};
const report = {origin: origin.origin, transport: live ? 'network' : 'dist', checks: [], artifacts: []};
const runLabel = 'Jalankan studi proyek';
const projectTitle = 'QA Arunika P0 P1';

async function context(options = {}) {
  const ctx = await browser.newContext({acceptDownloads: true, ...options});
  await ctx.route('https://www.googletagmanager.com/**', route => route.abort());
  await ctx.route('https://static.cloudflareinsights.com/**',route=>route.abort());
  await ctx.route('**/cdn-cgi/rum*',route=>route.abort());
  if (!live) await ctx.route(`${origin.origin}/**`, async route => {
    const path = new URL(route.request().url()).pathname;
    const file = path.endsWith('/') ? `${path}index.html` : path;
    const body = await readFile(new URL(`.${file}`, dist)).catch(() => null);
    await route.fulfill({status: body ? 200 : 404, contentType: types[file.split('.').at(-1)] ?? 'text/plain', body: body ?? 'not found'});
  });
  return ctx;
}

async function download(page, name, artifact) {
  const wait = page.waitForEvent('download');
  await page.getByRole('button', {name, exact: true}).click();
  const file = await wait;
  const data = await readFile(await file.path());
  if (evidence && artifact) {
    await writeFile(join(evidence, artifact), data);
    report.artifacts.push(artifact);
  }
  return data;
}

async function screenshot(page, name) {
  if (!evidence) return;
  await page.screenshot({path: join(evidence, name), fullPage: true});
  report.artifacts.push(name);
}

const row = (page, metric, table) => page.locator(`${table} tr`).filter({has: page.getByRole('rowheader', {name: metric, exact: true})});
async function exactText(locator, pattern) {
  await locator.getByText(pattern, {exact: typeof pattern === 'string'}).waitFor({state: 'visible'});
}

async function guided(page) {
  await page.goto(url('/studi/sambungan-arunika/'));
  const execute = page.getByRole('button', {name: 'Jalankan perbandingan', exact: true});
  await execute.click();
  assert.equal(await page.getByRole('spinbutton', {name: 'Permintaan pabrik (MW)', exact: true}).getAttribute('readonly'), '');
  await exactText(page.locator('#design-decision'), /Melanggar untuk kebutuhan 14 MW/);
  assert.match(await row(page, 'Energi pabrik tidak terlayani', '#metric-body').innerText(), /120 MWh/);
  await screenshot(page, 'p0-14mw-cap4.png');
  await page.locator('#input-factoryMW').evaluate(input => { input.value = '4'; });
  await execute.click();
  await exactText(page.locator('#design-decision'), /Tidak setara/);
  const mismatched = JSON.parse(await download(page, 'Ekspor JSON', 'p0-tidak-setara.json'));
  assert.equal(mismatched.comparison.verdict, null);
  assert.notEqual(mismatched.reference.identity.basisSha256, mismatched.alternative.identity.basisSha256);
  await page.getByText('Buat skenario kebutuhan baru', {exact: true}).click();
  await page.getByRole('spinbutton', {name: 'Permintaan untuk basis baru (MW)'}).fill('4');
  await page.getByRole('button', {name: 'Gunakan basis baru', exact: true}).click();
  await page.getByRole('heading', {name: 'Uji sambungan pabrik 4 MW di Arunika'}).waitFor();
  await execute.click();
  await exactText(page.locator('#design-decision'), /Memenuhi untuk kebutuhan 4 MW/);
  const export4 = JSON.parse(await download(page, 'Ekspor JSON', 'p0-basis-4.json'));
  assert.equal(export4.reference.factoryMW, 4);
  assert.equal(export4.alternative.identity.basisSha256, export4.reference.identity.basisSha256);
  const a = runStudy(arunikaStudy, arunikaStudy.reference);
  const b = runStudy(arunikaStudy, {...arunikaStudy.reference, factoryMW: 4, capMW: 4});
  const legacy = {...await createEvidence(arunikaStudy, a, b), schema: 'smartgridtwin-study/1', modelVersion: '1.0.0'};
  await page.locator('#restore-json').setInputFiles({name: 'arunika-lama.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy))});
  await page.getByText('Arsip memakai dua kebutuhan berbeda.', {exact: false}).waitFor();
  const file = JSON.parse(await download(page, 'Ekspor JSON', 'p0-legacy-terhitung-ulang.json'));
  assert.equal(file.reference.factoryMW, 4);
  assert.equal(file.alternative.metrics.factoryEns.value, 0);
  report.checks.push('locked 14 MW, separate 4 MW basis, migrated legacy input');
}

async function runProject(page) {
  await page.getByRole('button', {name: runLabel, exact: true}).click();
  await page.getByText('Hasil studi tersimpan pada revisi yang dihitung.', {exact: true}).waitFor();
}

async function saveRevision(page, name) {
  await page.getByLabel('Nama revisi baru', {exact: true}).fill(name);
  await page.getByRole('button', {name: 'Simpan revisi', exact: true}).click();
  await page.getByText('Revisi tersimpan.', {exact: true}).waitFor();
}

async function runWorkspace(page, ctx) {
  await page.goto(url('/workspace/'));
  await page.getByLabel('Nama proyek', {exact: true}).fill(projectTitle);
  await page.getByRole('button', {name: 'Duplikat Arunika', exact: true}).click();
  await page.waitForURL('**/workspace/arunika/#*');
  await page.getByRole('heading', {name: projectTitle, exact: true}).waitFor();
  const projectUrl = page.url();
  await page.getByRole('combobox', {name: 'Beban yang dibatasi', exact: true}).selectOption('PABRIK-BEBAN');
  await runProject(page);
  await exactText(page.locator('#run-decision'), /Melanggar/);
  assert.match(await row(page, 'Energi tidak terlayani (ENS)', '#project-metrics').innerText(), /120 MWh/);
  await page.getByRole('button', {name: 'Ubah F1', exact: true}).click();
  await page.getByLabel('Kapasitas nominal (MVA)', {exact: true}).fill('40');
  await page.getByLabel('R (Ω)', {exact: true}).fill('0.07');
  await page.getByLabel('X (Ω)', {exact: true}).fill('0.15');
  await page.locator('#branch-form').getByRole('button', {name: 'Terapkan perubahan'}).click();
  assert.ok(await page.getByRole('button', {name: runLabel, exact: true}).isDisabled());
  await saveRevision(page, 'F1 diperkuat');
  await page.getByRole('combobox', {name: 'Beban yang dibatasi', exact: true}).selectOption('');
  await page.getByLabel('Revisi acuan').selectOption({label: 'Arunika awal'});
  await runProject(page);
  await exactText(page.locator('#run-decision'), /Memenuhi/);
  assert.match(await row(page, 'Pembebanan penyulang maksimum', '#project-metrics').innerText(), /139,88[\s\S]*90,48/);
  await screenshot(page, 'p1-desain.png');
  const reinforced = JSON.parse(await download(page, 'Ekspor bukti JSON', 'p1-penguatan.json'));
  assert.equal(reinforced.referenceIdentity.basisSha256, reinforced.alternativeIdentity.basisSha256);
  assert.notEqual(reinforced.referenceIdentity.modelSha256, reinforced.alternativeIdentity.modelSha256);

  await page.getByLabel('Mode studi').selectOption('outage');
  await runProject(page);
  const outage = JSON.parse(await download(page, 'Ekspor bukti JSON', 'p1-gangguan.json'));
  assert.equal(outage.alternative.loadTotals['KOTA-BEBAN'].ens, 40);
  assert.equal(outage.alternative.loadTotals['PABRIK-BEBAN'].ens, 28);
  await page.getByLabel('Mode studi').selectOption('sensitivity');
  await runProject(page);
  await exactText(page.locator('#run-decision'), /Tidak setara/);
  const sensitivity = JSON.parse(await download(page, 'Ekspor bukti JSON', 'p1-sensitivitas.json'));
  assert.equal(sensitivity.alternativeIdentity.modelSha256, outage.alternativeIdentity.modelSha256);
  await page.getByRole('checkbox', {name: 'Terapkan variasi pada kedua revisi desain'}).check();
  await runProject(page);
  await exactText(page.locator('#run-decision'), /Keputusan alternatif/);

  const profile = (await download(page, 'Unduh contoh CSV profil')).toString();
  await page.locator('#profile-file').setInputFiles({name: 'salah.csv', mimeType: 'text/csv', buffer: Buffer.from('timestamp,load_id,p_kw,q_kvar\n2026-12-12T00:00+07:00,F1,5,0')});
  await page.getByText('Impor CSV gagal.', {exact: false}).waitFor();
  const adjusted = profile.replace(/,KOTA-BEBAN,([\d.]+),/g, (_, kw) => `,KOTA-BEBAN,${Number(kw) + 100},`);
  await page.locator('#profile-file').setInputFiles({name: 'profil-qa-lokal.csv', mimeType: 'text/csv', buffer: Buffer.from(adjusted)});
  await page.getByText('KOTA-BEBAN → bus Kota', {exact: false}).waitFor();
  await page.getByRole('button', {name: 'Terapkan profil', exact: true}).click();
  await saveRevision(page, 'Profil CSV');

  await page.locator('summary').filter({hasText: /^Bus$/}).click();
  await page.getByLabel('ID bus', {exact: true}).fill('QA-BUS');
  await page.getByLabel('Nama bus', {exact: true}).fill('Bus QA');
  await page.locator('#bus-form').getByRole('button', {name: 'Tambah', exact: true}).click();
  await page.getByLabel('ID cabang', {exact: true}).fill('QA-FEEDER');
  await page.getByLabel('Nama cabang', {exact: true}).fill('Feeder QA');
  await page.getByRole('combobox', {name: 'Bus dari', exact: true}).selectOption('Pabrik');
  await page.getByRole('combobox', {name: 'Bus ke', exact: true}).selectOption('QA-BUS');
  await page.locator('#branch-form').getByRole('button', {name: 'Tambah', exact: true}).click();
  await page.locator('summary').filter({hasText: /^Beban$/}).click();
  await page.getByLabel('ID beban', {exact: true}).fill('QA-LOAD');
  await page.getByLabel('Nama beban', {exact: true}).fill('Beban QA');
  await page.getByRole('combobox', {name: 'Bus beban', exact: true}).selectOption('QA-BUS');
  await page.getByLabel('P awal (kW)', {exact: true}).fill('100');
  await page.locator('#load-form').getByRole('button', {name: 'Tambah', exact: true}).click();
  await saveRevision(page, 'Topologi pengguna');
  await page.reload();
  await page.getByRole('heading', {name: projectTitle, exact: true}).waitFor();
  await exactText(page.locator('#revision-summary'), /Topologi pengguna/);
  assert.match(await page.locator('#project-tree').innerText(), /QA-FEEDER/);
  await page.getByLabel('Mode studi').selectOption('outage');
  await page.getByRole('combobox', {name: 'Aset terputus', exact: true}).selectOption('QA-FEEDER');
  await runProject(page);
  const changedOutage = JSON.parse(await download(page, 'Ekspor bukti JSON', 'p1-gangguan-proyek.json'));
  assert.ok(Math.abs(changedOutage.alternative.loadTotals['QA-LOAD'].ens - 0.2) < 1e-9);
  await page.getByText('Detail aset dan interval', {exact: true}).click();
  await page.locator('#run-tree').getByRole('button', {name: 'QA-FEEDER · Feeder QA', exact: true}).click();
  await page.locator('#detail-interval').selectOption('1020');
  assert.match(await page.locator('#project-detail-body').innerText(), /QA-FEEDER[\s\S]*terputus/);
  const exported = await download(page, 'Ekspor proyek JSON', 'p1-proyek-utuh.json');
  const data = JSON.parse(exported);
  assert.equal(data.revisions.length, 4);
  assert.equal(data.runs.length, 6);

  const clean = await context();
  try {
    const landed = await clean.newPage();
    await landed.goto(url('/workspace/'));
    await landed.locator('#import-project').setInputFiles({name: 'arunika.json', mimeType: 'application/json', buffer: exported});
    await landed.waitForURL('**/workspace/arunika/#*');
    assert.notEqual(landed.url(), projectUrl);
    await landed.getByRole('heading', {name: projectTitle, exact: true}).waitFor();
    await landed.getByRole('button', {name: 'Buka bukti', exact: true}).first().click();
    await landed.getByText('dihitung ulang dari revisi arsip.', {exact: false}).waitFor();
    assert.match(await row(landed, 'Energi tidak terlayani (ENS)', '#project-metrics').innerText(), /120 MWh/);
  } finally { await clean.close(); }

  const second = await ctx.newPage();
  await second.goto(projectUrl);
  await second.getByRole('heading', {name: projectTitle, exact: true}).waitFor();
  await page.getByLabel('Nama proyek', {exact: true}).fill('QA revisi tab pertama');
  await saveRevision(page, 'Revisi tab pertama');
  await second.getByLabel('Nama proyek', {exact: true}).fill('QA revisi tab kedua');
  await second.getByRole('button', {name: 'Simpan revisi', exact: true}).click();
  await second.getByText('Revisi berubah di tab lain.', {exact: false}).waitFor();
  await second.close();
  report.checks.push('editor, topology, CSV preview and save, three studies, durable revisions, fresh import, conflicting tabs');
}

try {
  if (evidence) await mkdir(evidence, {recursive: true});
  if (!live) {
    const cold = await context();
    let release;
    const resume = new Promise(resolve => { release = resolve; });
    await cold.route('**/engineering/workspace-*.js', async route => { await resume; await route.fallback(); });
    const startup = await cold.newPage();
    await startup.goto(url('/workspace/'), {waitUntil: 'commit'});
    const duplicate = startup.getByRole('button', {name: 'Duplikat Arunika', exact: true});
    await duplicate.waitFor();
    assert.ok(await duplicate.isDisabled());
    assert.ok(await startup.locator('#import-project').isDisabled());
    release();
    await startup.waitForLoadState('load');
    assert.ok(await duplicate.isEnabled());
    await cold.close();
    report.checks.push('controls gated during delayed script startup');
  }
  const ctx = await context({viewport: {width: 1360, height: 900}});
  const page = await ctx.newPage();
  const errors = [];
  const leaks = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (/profil-qa-lokal|QA-LOAD|QA%20Arunika/.test(`${request.url()} ${request.postData()}`)) leaks.push(request.url());
  });
  try {
    await guided(page);
    await runWorkspace(page, ctx);
  } catch (error) {
    if (evidence) await screenshot(page, 'workspace-browser-failure.png').catch(() => {});
    console.error(JSON.stringify({url: page.url(), errors, status: await page.locator('#workspace-status').textContent({timeout: 1000}).catch(() => '')}));
    throw error;
  }
  await page.setViewportSize({width: 360, height: 800});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await screenshot(page, 'p1-portrait.png');
  await page.setViewportSize({width: 390, height: 844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  assert.deepEqual(errors, []);
  assert.deepEqual(leaks, []);
  report.checks.push('360px layout, no browser exceptions, no fixture names or IDs in request payloads');
  if (evidence) await writeFile(join(evidence, 'workspace-browser-report.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  await ctx.close();
} finally { await browser.close(); }
