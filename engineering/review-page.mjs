export const reviewPage = `
  <section class="panel" id="project-review" aria-labelledby="review-heading">
    <h2 id="review-heading">Review dan penerimaan Arunika</h2>
    <p>Gunakan revisi tersimpan. Data pengukuran dan paket bukti tetap di perangkat ini.</p>
    <details class="panel" id="baseline-panel">
      <summary>Persyaratan wajib proyek</summary>
      <p id="baseline-version"></p><ol id="baseline-history"></ol>
      <p>Versi baru memakai aturan draf saat ini, termasuk ambang dan bukti. Perubahan ini memisahkan keputusan lama dari penerimaan baru.</p>
      <div class="fields">
        <label>Alasan revisi<input id="baseline-reason" maxlength="120"></label>
        <label>Aset wajib, pisahkan dengan koma<input id="baseline-assets" value="T1,F1,F-KOTA,F-PABRIK"></label>
        <label>Waktu gangguan<select id="baseline-mode"><option value="window">Jendela uji terpilih</option><option value="sweep">Seluruh waktu mulai</option></select></label>
        <label>ID aturan belum ditinjau, pisahkan dengan koma<input id="baseline-pending"></label>
      </div>
      <button type="button" id="baseline-save">Tetapkan versi wajib dari draf</button>
    </details>
    <p id="review-status" class="feedback" role="status"></p>
    <div class="article-flow">
      <details class="panel project-section" open>
        <summary>1. Rencana uji</summary>
        <div class="fields">
          <label>Versi rencana yang dibuka<select id="review-plan-open"></select></label>
          <label>Nama rencana<input id="review-plan-name" maxlength="120" value="Penerimaan Arunika"></label>
        </div>
        <p id="review-plan-identity"></p>
        <div class="table-wrap" role="region" aria-label="Daftar kriteria penerimaan" tabindex="0"><table>
          <thead><tr><th scope="col">Kriteria</th><th scope="col">Batas dan cakupan</th><th scope="col">Bukti</th><th scope="col">Tindakan</th></tr></thead>
          <tbody id="review-plan-rows"></tbody></table></div>
        <details id="review-rule-editor"><summary>Tambah atau ubah kriteria</summary>
          <form id="review-rule"><fieldset disabled>
            <div class="fields">
              <label>ID kriteria<input name="id" maxlength="40" required></label>
              <label>Judul kriteria<input name="title" maxlength="120" required></label>
              <label>Rujukan persyaratan dan versi<input name="source" maxlength="120" required></label>
              <label>Keluarga uji<select name="family"><option value="normal">Normal</option><option value="outage">Gangguan</option></select></label>
              <label>Metrik penerimaan<select name="metric"></select></label>
              <label>Cakupan kriteria<select name="scope"></select></label>
              <label>Aset pada kriteria<select name="asset"></select></label>
              <label>Sumber bukti<select name="evidence"></select></label>
              <label>Jendela evaluasi<select name="window"><option value="window">Dari awal profil</option><option value="event">Selama kejadian</option></select></label>
              <label>Awal evaluasi (jam)<input name="start" type="number" min="0" max="23.75" step="0.25" value="0" required></label>
              <label>Akhir evaluasi (jam)<input name="end" type="number" min="0.25" max="24" step="0.25" value="24" required></label>
              <label>Ambang <span id="review-rule-unit"></span><input name="limit" type="number" min="0" step="any" required></label>
            </div>
            <div class="actions project-actions"><button type="submit">Terapkan kriteria ke draf</button><button type="button" id="review-rule-reset">Kosongkan editor kriteria</button></div>
          </fieldset></form>
        </details>
        <div class="actions project-actions"><button type="button" id="review-plan-save">Simpan versi rencana</button></div>
      </details>
      <details class="panel project-section" id="review-measurements">
        <summary>2. Pengukuran</summary>
        <p>CSV observasi memakai timestamp ber-offset pada grid 15 menit dan ID aset. Gunakan tegangan line-to-line RMS dalam V atau kV dan arus ekuivalen dalam A atau kA.</p>
        <form id="review-observation"><fieldset disabled>
          <div class="fields">
            <label>Revisi observasi<select name="revision"></select></label>
            <label>Kasus observasi<select name="case"></select></label>
            <label>Nama dataset<input name="label" maxlength="120" required></label>
            <label>Rujukan alat atau dokumen<input name="source" maxlength="120" required></label>
            <label>Jenis observasi<select name="origin"><option value="synthetic">Sintetis</option><option value="field">Pengukuran lapangan</option></select></label>
            <label>Awal gangguan observasi (jam profil)<input name="start" type="number" min="0" max="23.75" step="0.25" value="17" required></label>
            <label>Akhir gangguan observasi (jam profil)<input name="end" type="number" min="0.25" max="24" step="0.25" value="19" required></label>
            <label>CSV pengukuran<input name="file" type="file" accept="text/csv,.csv" required></label>
          </div>
          <div class="actions project-actions"><button type="button" id="review-observation-template">Unduh contoh CSV pengukuran</button><button type="submit">Pratinjau CSV pengukuran</button></div>
        </fieldset></form>
        <div id="review-observation-preview" hidden><p id="review-observation-note"></p><ul id="review-observation-rows"></ul>
          <div class="actions project-actions"><button type="button" id="review-observation-save">Simpan dataset pengukuran</button><button type="button" id="review-observation-cancel">Batal pratinjau</button></div>
        </div>
      </details>
      <details class="panel project-section" open>
        <summary>3. Screening N-1 dan operasi normal</summary>
        <form id="review-run"><fieldset disabled>
          <div class="fields">
            <label>Pembanding P2<select name="reference"></select></label>
            <label>Revisi alternatif P2<select name="alternative"></select></label>
            <label>Rencana uji acuan<select name="referencePlan"></select></label>
            <label>Rencana uji alternatif<select name="alternativePlan"></select></label>
            <label><input name="screen" type="checkbox" checked> Sertakan screening N-1</label>
            <label>Mulai gangguan (jam profil)<input name="start" type="number" min="0" max="23.75" step="0.25" value="17" required></label>
            <label>Pulih dari gangguan (jam profil)<input name="end" type="number" min="0.25" max="24" step="0.25" value="19" required></label>
          </div>
          <details><summary>Cakupan kasus dan pengecualian</summary><p>Operasi normal dihitung terpisah. Screening membuka satu feeder atau trafo ekuivalen pada satu waktu. Model memakai satu sumber dan tanpa alih pasokan.</p>
            <p id="review-scope-time"></p><ul id="review-scope"></ul></details>
          <details><summary>Dataset untuk paket ini</summary><ul id="review-datasets"></ul></details>
          <div class="actions project-actions"><button type="submit" class="primary">Jalankan pengujian P2</button></div>
        </fieldset></form>
        <p id="review-progress-text" role="status"></p>
        <progress id="review-progress" max="1" value="0" aria-label="Progres pengujian" hidden></progress>
        <button type="button" id="review-cancel" hidden>Batalkan pengujian</button>
      </details>
      <section class="panel" id="review-results" aria-labelledby="review-results-title" hidden>
        <h3 id="review-results-title" tabindex="-1">Hasil paket review</h3><p id="review-result-identity"></p><p id="review-result-summary"></p><p id="project-decision" class="feedback"></p>
        <div class="actions project-actions"><button type="button" id="review-export-json">Ekspor paket review JSON</button>
          <button type="button" id="review-export-csv">Ekspor hasil review CSV</button><button type="button" id="review-replay">Jalankan ulang paket</button></div>
        <div class="table-wrap" role="region" aria-label="Hasil kasus P2" tabindex="0"><table class="review-case-table">
          <thead><tr><th scope="col">Kasus</th><th scope="col">Acuan</th><th scope="col">Alternatif</th><th scope="col">ENS alternatif (MWh)</th><th scope="col">Pembandingan</th></tr></thead>
          <tbody id="review-case-rows"></tbody></table></div>
        <section aria-labelledby="review-detail-title">
          <h4 id="review-detail-title" tabindex="-1">Detail kasus</h4>
          <div class="fields"><label>Sisi detail<select id="review-detail-side"><option value="alternative">Alternatif</option><option value="reference">Acuan</option></select></label></div>
          <p id="review-detail-status"></p><ul id="mandatory-results"></ul>
          <details><summary>Diagram dan waktu hasil</summary><ul id="review-diagram" class="line-diagram"></ul><ul id="review-trace"></ul></details>
          <div class="table-wrap" role="region" aria-label="Keputusan per kriteria dan sumber" tabindex="0"><table>
            <thead><tr><th scope="col">Kriteria</th><th scope="col">Bukti</th><th scope="col">Keputusan</th><th scope="col">Nilai, batas dan margin</th><th scope="col">Cakupan dan temuan</th></tr></thead>
            <tbody id="review-finding-rows"></tbody></table></div>
          <details><summary>Pasangan pengukuran dan residual</summary>
            <p id="review-pair-context"></p>
            <div class="table-wrap" role="region" aria-label="Ringkasan residual" tabindex="0"><table>
              <thead><tr><th scope="col">Aset dan metrik</th><th scope="col">Pasangan</th><th scope="col">Bias</th><th scope="col">MAE</th><th scope="col">Selisih maksimum</th></tr></thead><tbody id="review-observation-summary"></tbody></table></div>
            <div class="table-wrap" role="region" aria-label="Pasangan simulasi dan pengukuran" tabindex="0"><table>
              <thead><tr><th scope="col">Aset dan waktu</th><th scope="col">Metrik</th><th scope="col">Simulasi</th><th scope="col">Pengukuran</th><th scope="col">Residual</th></tr></thead><tbody id="review-pair-rows"></tbody></table></div>
            <div class="actions project-actions"><button type="button" id="review-pair-prev">Sampel sebelumnya</button><button type="button" id="review-pair-next">Sampel berikutnya</button></div>
          </details>
        </section>
      </section>
      <section class="panel" aria-labelledby="review-archive-title">
        <h3 id="review-archive-title">Paket review tersimpan</h3><ul id="review-archive" class="project-list"></ul>
      </section>
    </div>
  </section>`;
