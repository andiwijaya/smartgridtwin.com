import {reviewPage} from './review-page.mjs';

export const launcher = `<section class="page-intro"><h1>Workspace engineering</h1><p>Buat proyek radial dari model Arunika. Ubah jaringan, pasang profil beban 15 menit, dan jalankan studi pada revisi yang bisa dibuka kembali.</p></section>
  <section class="panel project-launch" data-workspace="launcher" aria-labelledby="projects-heading">
    <h2 id="projects-heading">Proyek lokal Arunika</h2>
    <form id="new-project"><fieldset id="launcher-controls" disabled><label for="new-name">Nama proyek<input id="new-name" required maxlength="120" value="Proyek Arunika"></label>
      <button class="primary" type="submit">Duplikat Arunika</button>
      <label for="import-project">Buka proyek dari berkas sebagai salinan<input id="import-project" type="file" accept="application/json,.json"></label>
    </fieldset></form><p>Berkas dapat berupa proyek Arunika atau paket review JSON.</p><p id="workspace-status" class="feedback" role="status"></p><ul id="project-list" class="project-list"></ul>
    <noscript><p>Proyek lokal memerlukan JavaScript. Tautan kasus studi tersedia di bawah.</p></noscript>
  </section>`;

function collection(kind, title, note, columns, form) {
  return `<details class="panel project-section" ${kind === 'branch' ? 'open' : ''}><summary>${title}</summary><p>${note}</p>
    <div class="table-wrap" role="region" aria-label="Daftar ${title}" tabindex="0"><table><thead><tr>${columns.map(column => `<th scope="col">${column}</th>`).join('')}<th scope="col">Tindakan</th></tr></thead><tbody id="${kind}-rows"></tbody></table></div>
    <form id="${kind}-form"><fieldset disabled><legend id="${kind}-legend">Tambah ${title.toLowerCase()}</legend><div class="fields">${form}</div>
      <div class="actions project-actions"><button type="submit" id="${kind}-apply">Tambah</button><button type="button" id="${kind}-cancel" hidden>Batal edit</button></div></fieldset></form>
  </details>`;
}

const identity = (kind) => `<label>ID<input name="id" required maxlength="40" pattern="[A-Za-z0-9][A-Za-z0-9._\-]{0,39}" aria-label="ID ${kind}"></label>
  <label>Nama<input name="label" required maxlength="120" aria-label="Nama ${kind}"></label>`;

export const editor = build => `<div data-workspace="editor" data-build="${build}"><section class="page-intro"><a class="back-link" href="/workspace/">← Daftar proyek</a><a class="back-link" href="/workspace/perencanaan/">Studi pemulihan dan kapasitas →</a><h1 id="project-heading">Proyek Arunika</h1><p>Model radial seimbang dengan satu sumber kaku. Semua proyek, profil, dan bukti disimpan di perangkat ini.</p><p id="workspace-status" role="status"></p></section>
  <noscript><p>Penyunting proyek memerlukan JavaScript.</p></noscript>
  <div id="project-editor" hidden>
    <section class="panel" aria-labelledby="revision-title"><h2 id="revision-title">Revisi proyek</h2>
      <div class="fields"><label>Revisi yang dibuka<select id="open-revision"></select></label><label>Nama proyek<input id="project-name" required maxlength="120"></label></div>
      <p id="revision-summary"></p><p><a href="#project-review" id="review-jump">Ke rencana uji dan review P2</a></p><form id="revision-form"><fieldset disabled><label>Nama revisi baru<input id="revision-name" required maxlength="120" value="Revisi jaringan"></label>
        <div class="actions project-actions"><button class="primary" type="submit">Simpan revisi</button><button type="button" id="discard-draft" disabled>Buang perubahan draf</button><button type="button" id="download-project">Ekspor proyek JSON</button></div></fieldset></form>
    </section>
    <div class="project-layout">
      <div class="article-flow">
        <details class="panel project-section"><summary>Sumber dan kriteria</summary><form id="source-form"><fieldset disabled>
          <div class="fields"><label>Bus sumber<select name="source"></select></label>
          <label>Tegangan sumber (p.u.)<input name="sourcePu" type="number" min="0.01" max="2" step="any" required></label>
          <label>Basis tegangan (kV line-to-line)<input name="baseKV" type="number" min="0.000001" step="any" required></label>
          <label>Basis daya (MVA)<input name="baseMVA" type="number" min="0.000001" step="any" required></label>
          <label>Tegangan minimum (p.u.)<input name="minPu" type="number" min="0" max="2" step="any" required></label>
          <label>Tegangan maksimum (p.u.)<input name="maxPu" type="number" min="0" max="2" step="any" required></label>
          <label>Pembebanan maksimum (%)<input name="maxLoading" type="number" min="0.01" max="1000" step="any" required></label>
          <label>ENS maksimum (MWh)<input name="maxEns" type="number" min="0" step="any" required></label></div>
          <button type="submit">Terapkan sumber dan kriteria</button></fieldset></form></details>
        ${collection('bus', 'Bus', 'Tambahkan bus, lalu hubungkan ke jaringan melalui suatu cabang.', ['ID','Nama'], identity('bus'))}
        ${collection('branch', 'Cabang', 'Trafo ditulis sebagai impedansi ekuivalen pada basis tegangan yang sama.', ['ID','Dari','Ke','R dan X (Ω)','Rating (MVA)'],
          `${identity('cabang')}<label>Jenis<select name="kind"><option value="feeder">Feeder</option><option value="transformer">Trafo ekuivalen</option></select></label>
          <label>Bus dari<select name="from"></select></label><label>Bus ke<select name="to"></select></label>
          <label>R (Ω)<input name="rOhm" type="number" min="0" step="any" required value="0.1"></label>
          <label>X (Ω)<input name="xOhm" type="number" min="0" step="any" required value="0.1"></label>
          <label>Rating (MVA)<input name="ratingMVA" type="number" min="0.000001" step="any" required value="20"></label>`)}
        ${collection('load', 'Beban', 'Beban baru memakai P dan Q awal pada seluruh interval. Impor CSV untuk profil yang berubah menurut waktu.', ['ID','Bus','Beban kritis','P puncak (kW)'],
          `${identity('beban')}<label>Bus beban<select name="bus"></select></label><label><input name="critical" type="checkbox"> Beban kritis</label>
          <label id="load-p-label">P awal (kW)<input name="p" type="number" min="0" step="any" value="0" required></label>
          <label id="load-q-label">Q awal (kvar)<input name="q" type="number" step="any" value="0" required></label>`)}
      </div>
      <section class="panel" aria-labelledby="diagram-title"><h2 id="diagram-title">Diagram satu garis</h2><p id="diagram-message"></p><ul class="line-diagram" id="project-tree"></ul>
        <h3>Profil dan basis</h3><p id="profile-current"></p><fieldset id="profile-controls" disabled>
        <button type="button" id="profile-example">Unduh contoh CSV profil</button><label for="profile-file">Pilih profil CSV<input id="profile-file" type="file" accept="text/csv,.csv"></label>
        <div id="profile-preview" hidden><p id="profile-pending" role="status"></p><ul id="profile-preview-loads"></ul><div class="actions project-actions"><button type="button" id="profile-apply">Terapkan profil</button><button type="button" id="profile-cancel">Batal impor</button></div></div></fieldset>
        <p><small>Kolom CSV <code>timestamp,load_id,p_kw,q_kvar</code>. Gunakan ISO 8601 ber-offset dan 96 interval per ID beban.</small></p>
      </section>
    </div>
    <section class="panel" aria-labelledby="study-heading"><h2 id="study-heading">Jalankan studi proyek</h2>
    <form id="project-run"><fieldset disabled><div class="fields">
      <label>Mode studi<select name="mode"><option value="normal">Normal dan sambungan</option><option value="outage">Gangguan satu aset</option><option value="sensitivity">Sensitivitas</option></select></label>
      <label id="compare-revision-control">Revisi acuan<select name="referenceId"></select></label>
    </div>
    <div class="fields" data-mode="normal"><label>Beban yang dibatasi<select name="capId"></select></label><label>Batas layanan (kW)<input name="capKW" type="number" min="0" step="any" value="4000"></label></div>
    <div class="fields" data-mode="outage" hidden><label>Aset terputus<select name="outageAsset"></select></label>
      <label>Mulai sejak awal profil (jam)<input name="outageStart" type="number" min="0" max="23.75" step="0.25" value="17"></label><label>Pulih sejak awal profil (jam)<input name="outageEnd" type="number" min="0.25" max="24" step="0.25" value="19"></label></div>
    <div class="fields" data-mode="sensitivity" hidden><label>Beban yang divariasikan<select name="sensitivityLoad"></select></label>
      <label>Pengali profil beban<input name="factor" type="number" min="0" max="5" step="any" value="1.4"></label>
      <label><input name="both" type="checkbox"> Terapkan variasi pada kedua revisi desain</label></div>
    <button class="primary" type="submit">Jalankan studi proyek</button></fieldset></form><p id="run-note" role="status"></p>
    </section>
    <section class="panel" id="project-results" hidden aria-labelledby="run-heading">
      <div class="result-heading"><div><h2 id="run-heading">Hasil studi proyek</h2><p id="run-decision" role="status"></p></div><div class="actions"><button type="button" id="project-run-csv">Ekspor hasil CSV</button><button type="button" id="project-run-json">Ekspor bukti JSON</button></div></div>
      <p id="run-identity"></p><div class="table-wrap" tabindex="0" role="region" aria-label="Metrik studi proyek"><table class="metrics-table"><thead><tr><th>Metrik</th><th>Acuan</th><th>Alternatif</th></tr></thead><tbody id="project-metrics"></tbody></table></div>
      <details><summary>Detail aset dan interval</summary><div class="fields"><label>Run<select id="detail-variant"><option value="reference">Acuan</option><option value="alternative" selected>Alternatif</option></select></label><label>Aset<select id="detail-asset"></select></label>
      <label>Interval<select id="detail-interval"></select></label></div><p>Diagram revisi yang dihitung</p><ul class="line-diagram" id="run-tree"></ul><div class="table-wrap detail-wrap" tabindex="0" role="region" aria-label="Data aset dan interval"><table><thead><tr id="project-detail-head"></tr></thead><tbody id="project-detail-body"></tbody></table></div></details>
    </section>
    <section class="panel"><h2>Bukti studi tersimpan</h2><ul id="archive-list" class="project-list"></ul></section>
    ${reviewPage}
  </div></div>`;
