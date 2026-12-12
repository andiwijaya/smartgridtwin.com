import {localePlugin} from '../tools/language.mjs';
import {build} from 'esbuild';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {evStudy} from './ev.mjs';
import {studies} from './studies.mjs';
import {runStudy} from './study.mjs';
import {methodologyP3,planningPage} from './planning-page.mjs';
import {example,networkStudy} from './restoration.mjs';
import {editor, launcher} from './workspace-page.mjs';
import {proposalPage,methodP4} from './proposal-page.mjs';
import {cases,initHome} from './home-study.mjs';

const studyPath = study => `/studi/${study.id}/`;

function page(title, description, path, body, styles, script = '') {
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · SmartGridTwin</title>
<meta name="description" content="${description}">
<link rel="canonical" href="https://smartgridtwin.com${path}"><link rel="stylesheet" href="${styles}">
${script}</head><body>
<a class="skip" href="#isi">Ke konten utama</a>
<header class="header"><div class="shell header-row"><a class="brand" href="/">SmartGrid<span>Twin</span></a>
<nav aria-label="Navigasi utama"><a href="/studi/">Studi</a><a href="/workspace/">Workspace</a><a href="/metodologi/">Metodologi</a><a href="/belajar/">Belajar</a></nav></div></header>
<main id="isi" class="shell" tabindex="-1">${body}</main>
<footer class="shell footer"><a href="/privacy/">Privasi dan analitik</a><a href="/play/">Kampanye Arunika</a></footer>
</body></html>`;
}

function studyPage(study) {
  const chartName = (study.chartLabel ?? study.chartKey.replaceAll('_', ' · '));
  const inputReference = study.fields.map(field => {
    const value = study.reference[field.key];
    const label = field.options ? field.options.find(([key]) => key === value)?.[1] : value;
    return `<div><dt>${field.label}</dt><dd id="reference-${field.key}">${label}</dd></div>`;
  }).join('');
  const demandEditor = study.lockedDemand ? `<p id="locked-basis">Kebutuhan terkunci 14 MW · 09.00–21.00 WIB · interval 15 menit.</p>
      <details class="fixture"><summary>Buat skenario kebutuhan baru</summary><form id="demand-form">
        <label for="demand-value">Permintaan untuk basis baru (MW)<input id="demand-value" type="number" min="0" max="25" step="any" required value="14"></label>
        <button type="submit" id="apply-demand" disabled>Gunakan basis baru</button></form></details>
      <p><a href="/workspace/">Buka workspace proyek Arunika</a></p>` : '';
  return `<div data-study="${study.id}">
  <section class="page-intro"><a class="back-link" href="/studi/">← Semua studi</a><h1 id="study-title">${study.title}</h1><p>${study.description}</p></section>
  <div class="setup-grid">
    <section class="panel" aria-labelledby="reference-heading"><h2 id="reference-heading">Skenario acuan</h2>
      <dl class="reference">${inputReference}</dl>
      ${demandEditor}
      <p>${study.fixture.source}. ${study.horizonMinutes / 60} jam, interval ${study.stepMinutes} menit.</p>
      <a href="/metodologi/#${study.id}">Periksa asumsi dan metode</a>
      <details class="fixture"><summary>Lihat profil dan parameter kasus</summary><pre>${JSON.stringify(study.fixture, null, 2).replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</pre></details>
    </section>
    <section class="panel" aria-labelledby="alternative-heading"><h2 id="alternative-heading">Alternatif</h2>
      <form id="study-form"><label for="study-preset">Pilihan skenario<select id="study-preset" disabled></select></label>
        <div id="study-fields" class="fields"></div><button class="primary" id="run-comparison" type="submit" disabled>Jalankan perbandingan</button>
      </form>
      <label class="import-label" for="restore-json">Buka konfigurasi JSON<input type="file" id="restore-json" accept="application/json,.json" disabled></label>
      <p id="form-status" class="feedback" role="status"></p>
      <noscript><p>Perbandingan interaktif memerlukan JavaScript. Profil dan asumsi dapat dibaca di halaman ini.</p></noscript>
    </section>
  </div>
  <section class="panel result" id="study-results" hidden aria-labelledby="result-heading">
    <div class="result-heading"><div><h2 id="result-heading">Hasil perbandingan</h2><p id="study-result-status" role="status"></p></div>
      <div class="actions"><button type="button" id="save-csv">Ekspor CSV</button><button type="button" id="save-json">Ekspor JSON</button></div></div>
    <p class="note" id="study-note" hidden></p>
    ${study.lockedDemand ? '<p id="design-decision" class="note" role="status"></p>' : ''}
    <div class="table-wrap" role="region" aria-label="Tabel hasil perbandingan" tabindex="0"><table class="metrics-table">
      <thead><tr><th scope="col">Metrik</th><th scope="col">Acuan</th><th scope="col">Alternatif</th></tr></thead>
      <tbody id="metric-body"></tbody></table></div>
    <section id="study-diagram" hidden><h3 id="diagram-heading">Diagram satu garis</h3><ul class="line-diagram" id="diagram-assets"></ul><p id="diagram-summary" role="status" tabindex="-1"></p></section>
    <figure class="study-chart"><figcaption>${chartName} menurut waktu simulasi</figcaption><canvas id="study-chart" width="880" height="232" role="img" aria-label="Grafik ${chartName}. Tabel per interval tersedia di bawah."></canvas>
      <div class="legend"><span class="reference-series">Acuan</span><span class="alternative-series">Alternatif</span>${Number.isFinite(study.chartLimit) ? '<span class="limit-series">Batas studi</span>' : ''}</div></figure>
    <details id="study-detail"><summary>Lihat data per interval dan aset</summary><div class="table-wrap detail-wrap" role="region" aria-label="Data interval" tabindex="0"><table><thead><tr id="detail-head"></tr></thead><tbody id="detail-body"></tbody></table></div></details>
  </section></div>`;
}

function studyLinks(items) {
  return `<div class="catalog">${items.map(study => `<article class="panel study-card"><p class="category">${study.group}</p><h2><a href="${studyPath(study)}">${study.shortTitle}</a></h2><p>${study.description}</p><a href="${studyPath(study)}" aria-label="Buka studi ${study.shortTitle}">Buka studi →</a></article>`).join('')}</div>`;
}

function methodology() {
  const notes = studies.map(study => `<section class="panel" id="${study.id}"><h2>${study.shortTitle}</h2><p>${study.fixture.source}. Model ${study.version}. Horizon ${study.horizonMinutes / 60} jam, interval ${study.stepMinutes} menit.</p><p>${study.method}</p><p><a href="${studyPath(study)}">Buka kasus</a></p></section>`).join('');
  return `<section class="page-intro"><h1>Metodologi engineering</h1><p>Periksa cara model menghasilkan angka, profil yang digunakan, dan batas interpretasi setiap hasil.</p></section>
  <div class="article-flow"><section class="panel"><h2>Status bukti</h2><p>Kasus publik memakai profil sintetis untuk studi perencanaan. Status penerimaan mengikuti skenario dan batas masing-masing kasus. Kalibrasi dengan pengukuran lapangan belum tersedia.</p>
  <p>Hasil Arunika mengikat versi solver, basis penilaian, revisi model, dan kejadian dengan SHA-256. Dua revisi desain dapat dibandingkan jika profil P/Q, identitas beban, horizon, dan kriteria setara. Perubahan kebutuhan membuat basis tersendiri. Status belum dapat dinilai menandai perhitungan atau data yang tidak lengkap.</p></section>
  <section class="panel" id="workspace-arunika"><h2>Proyek radial Arunika</h2><p>Workspace memakai model seimbang dengan satu sumber dan trafo impedansi seri yang dirujuk ke basis tegangan yang sama. CSV profil memakai P dalam kW, Q dalam kvar, dan 96 interval 15 menit per beban. Q positif menandai kebutuhan induktif. Profil dan hasil proyek disimpan di browser.</p>
  <p>Loading dan energi tidak terlayani dinilai terpisah. Angka energi yang terlayani berasal dari asumsi model dan setpoint layanan yang dipilih. Jika loading melewati rating, keputusan tetap melanggar batas jaringan walaupun ENS pada run tersebut nol. Saat suatu aset dibuka, kebutuhan di hilir tetap diperhitungkan.</p><a href="/workspace/">Buka workspace proyek</a></section>
  <section class="panel" id="review-arunika"><h2>Review dan penerimaan Arunika</h2>
  <p>Rencana uji berversi mengikat kriteria, sumber bukti, jendela waktu dan aset. Hasil simulasi dan pengukuran dievaluasi dengan nilai sebelum pembulatan. Cakupan bukti wajib yang belum lengkap menahan status memenuhi. Paket review menyimpan snapshot, versi aplikasi, solver, evaluator, input dan hasil. SHA-256 memeriksa integritas paket. Membuka arsip menampilkan hasil yang ditangkap saat pengujian.</p>
  <p>Screening N-1 membuka satu feeder atau trafo ekuivalen pada jendela 15 menit-aligned. Rekam kasus yang dikecualikan dan alasan. Gunakan hasil sesuai cakupan yang diuji. Model memakai satu sumber tetap dan tanpa alih pasokan, proteksi, maupun analisis hubung singkat.</p>
  <p>CSV observasi mencatat tegangan line-to-line RMS (V atau kV) dan arus RMS ekuivalen (A atau kA). Timestamp ber-offset dipasangkan tepat pada grid UTC 15 menit. Nilai residual menghitung pengukuran dikurangi simulasi. Dataset, nilai, dan sumbernya tetap di perangkat. Pembandingan dengan observasi mendukung review perencanaan. Kalibrasi lapangan memerlukan pekerjaan validasi tersendiri.</p>
  <a href="/workspace/">Buka workspace proyek Arunika</a></section>
  <section class="panel" id="verifikasi-numerik"><h2>Verifikasi numerik Arunika</h2>
  <p>Versi radial 1.0.0 dibandingkan dengan OpenDSSDirect.py 0.9.4 dan DSS C-API 0.14.5. Empat snapshot seimbang mencakup tanpa beban, sambungan langsung, pembatasan beban, dan penguatan F1. Kasus menyetarakan impedansi seri, beban P/Q, dan sumber kaku.</p>
  <p>Toleransi pembanding mencakup 0,00001 p.u. untuk tegangan, 0,001 MW atau MVAr per jalur, 0,06 A, dan 0,0001 MW rugi daya. Uji analitis dan uji isolasi dijalankan terpisah.</p>
  <ul><li><a href="/engineering/validation/reference-input.json">Input dan toleransi pembanding</a></li><li><a href="/engineering/validation/opendss-reference.json">Keluaran referensi OpenDSS</a></li><li><a href="https://opendss.epri.com/PowerFlow.html">Metode acuan EPRI OpenDSS</a></li></ul></section>${notes}</div>`;
}

export async function writeEngineeringSite(root, dist, commit, localizedAssets = new Map()) {
  const shared = join(dist, 'engineering');
  await mkdir(shared, {recursive: true});
  const stylesheet = Buffer.concat(await Promise.all(['site.css','proposal.css'].map(name=>readFile(join(root,'engineering',name)))));
  const cssName = `engineering-${createHash('sha256').update(stylesheet).digest('hex').slice(0, 12)}.css`;
  await writeFile(join(shared, cssName), stylesheet);
  async function scriptsFor(lang) {
    const bundle = await build({absWorkingDir: root, plugins:[localePlugin(root,lang)], entryPoints: {worker:'engineering/study-worker.mjs',proposal:'engineering/proposal-ui.mjs',planning: 'engineering/planning-ui.mjs', study: 'engineering/app.mjs', privacy: 'engineering/telemetry.mjs', workspace: 'engineering/workspace.mjs'}, outdir: shared,
      entryNames: '[name]-[hash]', format: 'esm', target: 'es2022', bundle: true, minify: true, metafile: true});
    return Object.fromEntries(Object.keys(bundle.metafile.outputs).map(path => {
      const file = path.split('/').at(-1);
      return [file.split('-')[0], file];
    }));
  }
  const scripts = await scriptsFor('id');
  const en = await scriptsFor('en');
  for (const key of Object.keys(scripts)) localizedAssets.set('/engineering/'+scripts[key],'/engineering/'+en[key]);
  const validation = join(shared, 'validation');
  await mkdir(validation, {recursive: true});
  await writeFile(join(shared,'arunika-grid.png'),await readFile(join(root,'engineering/validation/arunika-grid.png')));
  for (const name of ['reference-input.json', 'opendss-reference.json','arunika-p4.json','arunika-input.json','arunika-islands.json']) {
    await writeFile(join(validation, name), await readFile(join(root, 'engineering', 'validation', name)));
  }
  const pages = [
    ['/workspace/usulan/', 'Usulan terpadu Arunika', 'Uji usulan gabungan, kontingensi, pemulihan, validasi dan tindak lanjut.', proposalPage(/^[a-f0-9]{40}$/.test(commit)?commit:'local',scripts.worker), 'proposal'],
    ['/workspace/perencanaan/', 'Pemulihan dan kapasitas Arunika', 'Screening gangguan, jalur cadangan, kapasitas beban, PLTS dan EV.', planningPage(/^[a-f0-9]{40}$/.test(commit)?commit:'local'), 'planning'],
    ['/studi/', 'Studi engineering', 'Jalankan dan bandingkan studi mikrogrid, pembangkit, dan jaringan distribusi.',
      `<section class="page-intro"><h1>Studi engineering</h1><p>Pilih pertanyaan, jalankan acuan dan alternatif, lalu periksa keputusan terhadap batas teknis.</p></section>${studyLinks(studies)}`],
    ['/workspace/', 'Workspace engineering', 'Buka model, periksa parameter, dan bandingkan bukti teknik.',
      `<a class="back-link" href="/workspace/perencanaan/">Bandingkan desain, pemulihan dan kapasitas Arunika →</a>${launcher}<h2 class="workspace-catalog-title">Kasus studi bawaan</h2>${studyLinks(studies)}`, 'workspace'],
    ['/workspace/arunika/', 'Editor proyek Arunika', 'Sunting jaringan, uji penerimaan, dan simpan paket review proyek radial.', editor(/^[a-f0-9]{40}$/.test(commit) ? commit : 'local'), 'workspace'],
    ['/metodologi/', 'Metodologi engineering', 'Asumsi, satuan, batas dan status verifikasi model SmartGridTwin.', methodology()+methodologyP3+methodP4],
    ['/belajar/', 'Belajar sistem tenaga', 'Dasar listrik, panduan komponen, misi, dan studi terpandu berbahasa Indonesia.',
      `<section class="page-intro"><h1>Belajar sistem tenaga</h1><p>Mulai dari cara membaca satuan dan aliran energi. Terapkan konsepnya dengan mengubah satu keputusan pada satu waktu.</p></section>
        <div class="article-flow"><section class="panel"><h2>Dasar listrik</h2><p>Daya menunjukkan laju penggunaan energi. Beban 5 kW selama 2 jam memakai energi 10 kWh. Pada studi jaringan, periksa juga rating MVA dan tegangan bus karena keduanya membatasi sambungan.</p><ul><li><a href="/article">kW vs kWh · artikel bahasa Inggris</a></li><li><a href="/panduan-komponen-energi/">Panduan komponen energi</a></li><li><a href="/studi/ev-baterai/">Praktik membaca kW dan kWh pada mikrogrid EV</a></li></ul></section>
        <section class="panel"><h2>Misi terpandu</h2><ul><li><a href="/play/">Kampanye Arunika</a> · <a href="/tutorial/">tutorial jaringan</a></li><li><a href="/solar-lab/">Solar Lab</a> · <a href="/solar-lab/tutorial/">tutorial solar</a></li><li><a href="/wind-lab/">Wind Lab</a> · <a href="/wind-lab/tutorial/">tutorial angin</a></li><li><a href="/micro-hydro-lab/">Micro Hydro Lab</a> · <a href="/micro-hydro-lab/tutorial/">tutorial mikrohidro</a></li><li><a href="/microgrid/">Simulator EV dan baterai</a></li></ul></section>
        <section class="panel"><h2>Studi mandiri</h2><p>Ubah jadwal atau batas, catat hasil acuan, dan tunjukkan kapan alternatif memenuhi kriteria.</p><a href="/studi/">Lihat katalog studi</a></section></div>`],
    ['/privacy/', 'Privasi dan analitik', 'Cara SmartGridTwin memproses simulasi, ekspor, dan analitik.',
      `<section class="page-intro"><h1>Privasi dan analitik</h1></section><article class="panel article-flow"><p>Studi engineering dihitung di browser. Parameter, profil, dan berkas JSON yang dibuka diproses di perangkat. Ekspor dibuat di browser. Progres kampanye dan checkpoint mikrogrid lama memakai penyimpanan browser.</p><p>Cloudflare Web Analytics mengukur kunjungan dan performa halaman. Beranda dan beberapa halaman misi juga menggunakan Google Analytics untuk tampilan halaman dan klik navigasi. Event interaksi studi terpisah dan nonaktif sampai diaktifkan. Event mencatat kategori pembukaan, perbandingan, atau ekspor serta rute publik. Angka engineering, isi berkas, dan konfigurasi studi tetap diproses di perangkat.</p><label><input type="checkbox" id="study-analytics" disabled> Aktifkan analitik studi</label><p role="status" id="analytics-status"></p></article>`, 'privacy'],
    ...studies.map(study => [studyPath(study), study.title, study.description, studyPage(study), 'study']),
  ];
  await Promise.all(pages.map(async ([path, title, description, body, interactive]) => {
    const dir = join(dist, path.slice(1));
    await mkdir(dir, {recursive: true});
    const intro=interactive==='planning'||interactive==='workspace'?'<nav class="actions" aria-label="Studi terpadu"><a href="/workspace/usulan/">Usulan &amp; pemulihan P4 →</a> <a href="/workspace/usulan/#lab">Validation Lab</a> <a href="/workspace/usulan/#laporan">Contoh laporan</a></nav>':'';
    await writeFile(join(dir, 'index.html'), page(title, description, path, intro+body, `/engineering/${cssName}`,
      interactive ? `<script type="module" src="/engineering/${scripts[interactive]}"></script>` : ''));
  }));

  const reference = runStudy(evStudy, evStudy.reference);
  const alternative = runStudy(evStudy, evStudy.alternatives[0].input);
  const peak = new Intl.NumberFormat('id-ID', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const a=networkStudy(example('A')), b=networkStudy(example('B')), trip=b.evaluate('F1',68,76);
  const home = (await readFile(join(root, 'index.html'), 'utf8'))
    .replace('{{P4_HOME}}','('+initHome.toString()+')('+JSON.stringify(await cases())+')')
    .replaceAll('{{A_PEAK}}',peak.format(a.evaluate().loading))
    .replaceAll('{{B_PEAK}}',peak.format(b.evaluate().loading))
    .replaceAll('{{B_ENS}}',String(trip.ens)).replaceAll('{{B_CRITICAL}}',String(trip.critical));
  await writeFile(join(dist, 'index.html'), home.replace('{{EV_REFERENCE_PEAK}}', peak.format(reference.metrics.peak.value))
    .replace('{{EV_ALTERNATIVE_PEAK}}', peak.format(alternative.metrics.peak.value)));
  const map = await readFile(join(root, 'sitemap.xml'), 'utf8');
  await writeFile(join(dist, 'sitemap.xml'), map.replace('</urlset>', `${pages.map(([path]) => `  <url><loc>https://smartgridtwin.com${path}</loc></url>`).join('\n')}\n</urlset>`));
}
