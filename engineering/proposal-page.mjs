export const proposalPage=(build,worker)=>`
<section id="proposal" data-build="${build}" data-worker="/engineering/${worker}">
  <header class="page-intro">
    <a href="/workspace/">← Workspace</a> · <a href="/workspace/perencanaan/">Studi P3 dan arsip</a>
    <h1>Studi terpadu Arunika</h1>
    <p>Uji permintaan, pemulihan, bukti dan tindakan pada satu revisi. Data tersimpan di browser ini setelah Anda memilih Simpan.</p>
  </header>
  <div id="verdict" role="status"></div>
  <section class="panel">
    <div class="actions">
      <label>Alternatif<select id="preset"></select></label>
      <label>Proyek dan revisi lokal<select id="local"></select></label>
      <label>Buka paket P4 atau bagian berurutan<input id="package" type="file" accept=".json" multiple></label>
    </div>
    <p id="context"></p><p id="message" role="status"></p>
    <div class="actions"><label>Alasan revisi<input id="reason" maxlength="120" value="Uji alternatif"></label>
    <button id="persist">Simpan revisi</button><button id="restore">Pulihkan draf</button>
    <button id="save-result">Simpan hasil</button><button id="json">Unduh JSON</button><button id="replay4">Replay</button></div>
  </section>
  <nav id="tabs" aria-label="Langkah studi"></nav>
  <div id="busy" hidden><progress id="progress4"></progress><button id="stop4">Batalkan</button></div>
  <div id="content4"></div>
  <p>Profil contoh sintetis · WIB · perencanaan kuasi-statis · <a href="/metodologi/#arunika-p4">Metode dan keterbatasan</a></p>
  <noscript>Aktifkan JavaScript untuk menjalankan perhitungan lokal dan membuka paket.</noscript>
</section>`;
export const methodP4=`<section class="panel" id="arunika-p4"><h2>Usulan, pemulihan dan validasi P4</h2>
<p>Model radial seimbang memakai 96 titik seperempat jam. P dan Q cabang diukur dari ujung kirim. Beban induktif menyerap Q positif. Injeksi PV mengurangi permintaan neto. Batas arus memakai MVA nominal dan tegangan nominal. Pencarian mengevaluasi target persis dan seluruh kisi tanpa interpolasi.</p>
<p>N-1 membuka satu aset. Tunda dalam detik, akhir eksklusif. Penghubung cadangan memasok bus tujuan yang diisolasi secara lokal, satu sumber per bus, prioritas kecil lebih dahulu lalu ID. Beban kritis mendapat prioritas. Layanan parsial mengikuti batas MW. Uji tegangan, arus dan kapasitas sumber termasuk beban awal sebelum transfer. Model tidak melakukan manuver fisik. PV biasa berhenti di pulau. BESS ekuivalen memasok kelompok kritis utuh sampai batas SOC, daya atau MVA, setelah rugi konversi. Isi ulang hanya dari jaringan utama.</p>
<p>ENS mengintegralkan daya yang tidak terlayani. Defisit EV mengukur kekurangan saat tenggat, jangan dijumlahkan dengan ENS. SAIFI, SAIDI dan EENS memerlukan populasi serta frekuensi dan bobot eksplisit. Perkiraan tahunan bersifat kondisional. Studi ini tidak menilai proteksi, transien atau ketidakseimbangan fase.</p>
<p>FAIL menunjukkan pelanggaran sah. UNKNOWN menandai cakupan atau bukti kurang. PASS terbatas pada syarat yang diperiksa. Status studi dan penerimaan proyek terpisah. CSV V/kV, A/kA, kW/MW dan kvar/MVAr berzona dipasangkan tepat. Status 0 terbuka dan 1 tertutup memakai detik. Residual = pengukuran dikurangi model. R² memakai varians pengukuran. Fit satu faktor memisahkan 64 interval awal dan 32 akhir. Catat resolusi, ketidakpastian serta masa kalibrasi. Deklarasi asal pengguna dan checksum tidak mengesahkan alat.</p>
<a href="/workspace/usulan/#C">Ulangi gangguan C</a> · <a href="/workspace/usulan/#gabungan">Ulangi kapasitas gabungan</a> · <a href="/engineering/validation/arunika-p4.json">Sepuluh pembanding OpenDSS</a></section>`;
