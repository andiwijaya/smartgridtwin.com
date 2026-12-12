import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {evaluateProject, newProject, newRevision, projectFileText, summarizeRun} from '../engineering/project-files.mjs';
import {checksum} from '../engineering/study.mjs';

const runtime = process.env.SMARTGRID_QA_PLAYWRIGHT;
const {chromium} = await import(runtime ? pathToFileURL(runtime).href : 'playwright');
const browser = await chromium.launch({executablePath: process.env.SMARTGRID_QA_CHROMIUM, args: ['--disable-webgl']});
const live = process.env.SMARTGRID_ENGINEERING_URL;
const origin = new URL(live ?? 'https://smartgridtwin.com');
const evidence = process.env.SMARTGRID_QA_EVIDENCE;
const dist = new URL('../dist/', import.meta.url);
const url = path => new URL(path, origin).href;
const types = {html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp'};
const privateName = 'P2-QA-PrivateProject';
const sourceMarker = 'P2-QA-PrivateInstrument';
const errors = [];
const leakage = [];
const checks = [];
const artifacts = [];
let stress = null;

async function context(options = {}) {
  const ctx = await browser.newContext({acceptDownloads: true, ...options});
  ctx.on('request', request => {
    const wire = `${request.url()} ${request.postData() ?? ''}`;
    if ([privateName, sourceMarker, 'PRIVATE-MEASURE-QA'].some(token => wire.includes(token))) leakage.push(request.url());
  });
  ctx.on('page', page => page.on('pageerror', error => errors.push(error.message)));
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

async function artifact(name, body) {
  if (evidence) {
    await writeFile(join(evidence, name), body);
    artifacts.push(name);
  }
}

const status = (page, text) => page.locator('#review-status').getByText(text, {exact: true}).waitFor();
const click = (page, name) => page.getByRole('button', {name, exact: true}).click();

async function download(page, button, name) {
  const promise = page.waitForEvent('download');
  await click(page, button);
  const payload = await readFile(await (await promise).path());
  await artifact(name, payload);
  return payload;
}

async function openFile(page, name, buffer, error = false) {
  await page.goto(url('/workspace/'));
  await page.locator('#import-project').setInputFiles({name, mimeType: 'application/json', buffer});
  if (!error) await page.waitForURL('**/workspace/arunika/#*');
}

async function run(page) {
  const count = await page.locator('#review-archive button').count();
  await click(page, 'Jalankan pengujian P2');
  await page.waitForFunction(old => document.querySelectorAll('#review-archive button').length === old + 1, count);
  await status(page, 'Paket review tersimpan.');
}

async function measurementRule(page) {
  await page.getByText('Tambah atau ubah kriteria', {exact: true}).click();
  const form = page.locator('#review-rule');
  await form.getByLabel('ID kriteria').fill('FIT-SUMBER');
  await form.getByLabel('Judul kriteria').fill('Kesesuaian tegangan sumber');
  await form.getByLabel('Rujukan persyaratan dan versi').fill('QA simulasi A');
  await form.getByLabel('Metrik penerimaan').selectOption('voltageError');
  await form.getByLabel('Aset pada kriteria').selectOption('Sumber');
  await form.getByLabel('Akhir evaluasi (jam)').fill('0.75');
  await form.locator('[name=limit]').fill('0.15');
  await click(page, 'Terapkan kriteria ke draf');
  await status(page, 'Kriteria diterapkan pada draf.');
  await page.getByLabel('Nama rencana', {exact: true}).fill('Penerimaan P2 + observasi');
  await click(page, 'Simpan versi rencana');
  await status(page, 'Versi rencana uji tersimpan.');
}

async function addMeasurements(page, rows) {
  const form = page.locator('#review-observation');
  await form.getByLabel('Nama dataset').fill('PRIVATE-MEASURE-QA');
  await form.getByLabel('Rujukan alat atau dokumen').fill(sourceMarker);
  await form.getByLabel('CSV pengukuran').setInputFiles({name: 'observasi.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\n'))});
  await click(page, 'Pratinjau CSV pengukuran');
}

try {
  if (evidence) await mkdir(evidence, {recursive: true});
  const desktop = await context({viewport: {width: 1360, height: 900}});
  const page = await desktop.newPage();
  await page.goto(url('/workspace/'));
  await page.getByLabel('Nama proyek', {exact: true}).fill(privateName);
  await click(page, 'Duplikat Arunika');
  await page.waitForURL('**/workspace/arunika/#*');
  await click(page, 'Ubah F1');
  await page.getByLabel('Rating (MVA)', {exact: true}).fill('40');
  await page.getByLabel('R (Ω)', {exact: true}).fill('0.07');
  await page.getByLabel('X (Ω)', {exact: true}).fill('0.15');
  await page.locator('#branch-form').getByRole('button', {name: 'Terapkan perubahan', exact: true}).click();
  await page.getByLabel('Nama revisi baru').fill('F1 diperkuat');
  await click(page, 'Simpan revisi');
  await page.getByText('Revisi tersimpan.', {exact: true}).waitFor();
  await page.getByRole('link', {name: 'Ke rencana uji dan review P2'}).click();
  await page.getByRole('button', {name: 'Simpan versi rencana', exact: true}).press('Enter');
  await status(page, 'Versi rencana uji tersimpan.');
  await run(page);
  const initial = JSON.parse(await download(page, 'Ekspor paket review JSON', 'normal-dan-n1.json'));
  assert.equal(initial.summary.alternative.executed, 4);
  assert.equal(initial.cases[0].results.alternative.status, 'pass');
  assert.ok(Math.abs(initial.cases[0].results.alternative.metrics.loading.value - 90.48124655336952) < 1e-7);
  assert.deepEqual(initial.cases.filter(item => item.asset).map(item => item.asset).sort(), ['F-KOTA', 'F-PABRIK', 'F1', 'T1']);
  const outage = initial.cases.find(item => item.asset === 'F1').results.alternative;
  assert.deepEqual([outage.status, outage.service.ens, outage.service.criticalEns], ['fail', 68, 40]);
  await click(page, 'Lepas F1');
  assert.match(await page.locator('#review-detail-status').innerText(), /68 MWh.*40 MWh/);
  await artifact('gangguan-f1.png', await page.screenshot());

  await measurementRule(page);
  await run(page);
  const missing = JSON.parse(await download(page, 'Ekspor paket review JSON', 'pengukuran-wajib-hilang.json'));
  assert.deepEqual([missing.cases[0].results.alternative.simulation, missing.cases[0].results.alternative.measurement], ['pass', 'unknown']);
  assert.ok(missing.input.plans.alternative.parentId);
  assert.notEqual(initial.input.plans.alternative.sha256, missing.input.plans.alternative.sha256);
  assert.match(await page.locator('#review-detail-status').innerText(), /Simulasi Memenuhi · pengukuran Belum dapat dinilai/);
  await artifact('pengukuran-wajib-hilang.png', await page.screenshot());

  await page.getByText('2. Pengukuran', {exact: true}).click();
  const obs = ['timestamp,asset_id,metric,value,unit', '2026-12-11T00:00:00+07:00,Sumber,voltage_ll_rms,20100,V',
    '2026-12-10T17:15:00.000Z,Sumber,voltage_ll_rms,20,kV', '2026-12-10T17:30:00Z,Sumber,voltage_ll_rms,19.9,kV'];
  await addMeasurements(page, [...obs, '2026-12-10T17:00:00Z,Sumber,voltage_ll_rms,20,kV']);
  await page.locator('#review-status').getByText(/Duplikat/).waitFor();
  assert.ok(await page.locator('#review-observation-preview').isHidden());
  await addMeasurements(page, obs);
  await status(page, 'CSV valid. Simpan dataset untuk memasukkannya ke pengujian.');
  await click(page, 'Simpan dataset pengukuran');
  await status(page, 'Dataset pengukuran tersimpan.');
  await run(page);
  const packageBuffer = await download(page, 'Ekspor paket review JSON', 'paket-review-utuh.json');
  const complete = JSON.parse(packageBuffer);
  const actual = complete.cases[0].results.alternative;
  assert.equal(actual.status, 'pass');
  assert.equal(actual.pairs.length, 3);
  assert.ok(Math.abs(actual.observations[0].mae - 1 / 15) < 1e-8);
  assert.equal(complete.cases[0].comparison.status, 'different-evidence');
  assert.equal(complete.input.revisions.alternative.identity.basisSha256, missing.input.revisions.alternative.identity.basisSha256);
  assert.match((await download(page, 'Ekspor hasil review CSV', 'hasil-review.csv')).toString(), /"FIT-SUMBER","voltageError","kV","agreement","pass"/);

  const clean = await context({viewport: {width: 360, height: 820}});
  const cleanPage = await clean.newPage();
  await openFile(cleanPage, 'review.json', packageBuffer);
  await cleanPage.locator('#review-result-identity').getByText(/Snapshot arsip/).waitFor();
  const reopened = JSON.parse(await download(cleanPage, 'Ekspor paket review JSON', 'paket-dibuka-ulang.json'));
  assert.equal(reopened.sha256, complete.sha256);
  assert.equal(reopened.cases[0].results.alternative.pairs.length, 3);
  assert.ok(await cleanPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await artifact('arsip-360.png', await cleanPage.screenshot());

  const {sha256, ...historical} = reopened;
  historical.solverVersion = 'radial-balanced/0.9.0';
  historical.evaluatorVersion = 'arunika-review/0.9.0';
  const oldPackage = {...historical, sha256: await checksum(historical)};
  await openFile(cleanPage, 'solver-legacy.json', Buffer.from(JSON.stringify(oldPackage)));
  await cleanPage.locator('#review-result-identity').getByText(/Snapshot arsip.*0\.9\.0/).waitFor();
  await click(cleanPage, 'Jalankan ulang paket');
  await status(cleanPage, 'Paket review tersimpan.');
  const replay = JSON.parse(await download(cleanPage, 'Ekspor paket review JSON', 'replay-versi-baru.json'));
  assert.equal(replay.replayOf, oldPackage.id);
  assert.notEqual(replay.solverVersion, oldPackage.solverVersion);
  const invalid = {...reopened, comparison: 'forged'};
  await openFile(cleanPage, 'rusak.json', Buffer.from(JSON.stringify(invalid)), true);
  await cleanPage.locator('#workspace-status').getByText(/Checksum paket review tidak cocok/).waitFor();

  const oldFixture = process.env.SMARTGRID_P2_P1_FIXTURE;
  let p1;
  if (oldFixture) p1 = await readFile(oldFixture);
  else {
    const fixture = await newProject('Proyek P1');
    const scenario = {type: 'normal'};
    fixture.runs.push(summarizeRun(await evaluateProject(fixture, {referenceId: fixture.activeId,
      alternativeId: fixture.activeId, referenceScenario: scenario, alternativeScenario: scenario})));
    p1 = Buffer.from(projectFileText(fixture));
  }
  await openFile(cleanPage, 'asli-p1.json', p1);
  await cleanPage.locator('#archive-list').getByRole('button', {name: 'Buka bukti'}).first().click();
  await cleanPage.locator('#run-identity').getByText(/radial-balanced/).waitFor();
  await cleanPage.getByRole('button', {name: 'Simpan versi rencana', exact: true}).click();
  await status(cleanPage, 'Versi rencana uji tersimpan.');
  await cleanPage.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, ...args) {
      if (value.reviews?.length) throw new DOMException('Kuota QA habis.', 'QuotaExceededError');
      return original.call(this, value, ...args);
    };
  });
  await click(cleanPage, 'Jalankan pengujian P2');
  await status(cleanPage, 'Kuota QA habis.');
  assert.equal(await cleanPage.locator('#review-archive button').count(), 0);
  const unsaved = JSON.parse(await download(cleanPage, 'Ekspor paket review JSON', 'paket-tersedia-saat-kuota-gagal.json'));
  assert.equal(unsaved.cases[0].id, 'normal');
  assert.ok(unsaved.cases[0].results.alternative);
  await cleanPage.reload();
  await cleanPage.locator('#project-editor').waitFor();
  assert.equal(await cleanPage.locator('#review-archive button').count(), 0);

  const heavy = await newProject('Uji cakupan 79 cabang');
  const draft = structuredClone(heavy.revisions[0]);
  for (let index = draft.model.branches.length; index < 79; index += 1) {
    const id = `QA-BUS-${index}`;
    draft.model.buses.push({id, label: 'Bus QA'});
    draft.model.branches.push({id: `QA-F-${index}`, label: 'Feeder QA', kind: 'feeder', from: draft.model.source, to: id, ratingMVA: 20, rOhm: 0, xOhm: 0});
  }
  const largeRevision = await newRevision('79 cabang uji', draft);
  heavy.activeId = largeRevision.id;
  heavy.revisions = [largeRevision];
  await page.setViewportSize({width: 390, height: 820});
  await openFile(page, '79-cabang.json', Buffer.from(projectFileText(heavy)));
  await click(page, 'Simpan versi rencana');
  await status(page, 'Versi rencana uji tersimpan.');
  const cdp = await desktop.newCDPSession(page);
  const heapBefore = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  const cancelStart = performance.now();
  await click(page, 'Jalankan pengujian P2');
  await page.waitForFunction(() => document.getElementById('review-progress').value >= 1);
  await click(page, 'Batalkan pengujian');
  await status(page, 'Paket parsial tersimpan.');
  const cancelMilliseconds = Math.round(performance.now() - cancelStart);
  const partial = JSON.parse(await download(page, 'Ekspor paket review JSON', 'stress-paket-parsial.json'));
  assert.equal(partial.cancelled, true);
  assert.equal(partial.summary.alternative.candidates, 79);
  assert.ok(partial.summary.alternative.unfinished > 0);
  const fullStart = performance.now();
  await run(page);
  const fullMilliseconds = Math.round(performance.now() - fullStart);
  const full = JSON.parse(await download(page, 'Ekspor paket review JSON', 'stress-paket-penuh.json'));
  assert.equal(full.summary.alternative.executed, 79);
  assert.equal(full.summary.alternative.unfinished, 0);
  await cdp.send('HeapProfiler.collectGarbage');
  const heapAfter = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  stress = {branches: 79, intervals: 96, cancelMilliseconds, fullMilliseconds, heapBefore, heapAfter};
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await artifact('hasil-390.png', await page.screenshot());
  assert.deepEqual(errors, []);
  assert.deepEqual(leakage, []);
  checks.push('normal pass, four N-1 cases, F1 68 MWh ENS and 40 MWh critical',
    'versioned requirements, required measurement missing, CSV validation, three paired voltage readings',
    'portable package, cross-version snapshot and replay, corrupt import, original P1, 360px, no payload leakage',
    'keyboard, quota transaction rollback with export recovery, 79-branch stress, 390px with WebGL disabled');
  const report = {origin: origin.origin, transport: live ? 'network' : 'dist', build: complete.build, checks, stress, artifacts};
  if (evidence) await writeFile(join(evidence, 'review-browser-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
