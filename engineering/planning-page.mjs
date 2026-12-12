const number=(id,label,value,step='any')=>`<label>${label}<input id="${id}" type="number" step="${step}" value="${value}" required></label>`;
const select=(id,label,options=[])=>`<label>${label}<select id="${id}">${options.map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label>`;

export const planningPage=build=>`<div id="planning" data-build="${build}">
<header class="page-intro"><a class="back-link" href="/workspace/">← Workspace</a>
<h1>Studi jaringan Arunika</h1>
<p>Bandingkan penguatan feeder dan pemulihan Kota. Contoh sintetis 20 kV · 11 Desember 2026 WIB · langkah 15 menit.</p>
<nav class="jump"><a href="#desain">Desain</a><a href="#pemulihan">Pemulihan</a><a href="#sapuan">N-1</a><a href="#kapasitas">Kapasitas</a><a href="#bukti">Bukti</a><a href="/metodologi/#metode-p3">Metode</a></nav></header>
<noscript>Aktifkan JavaScript untuk menghitung studi di perangkat ini.</noscript>
<section id="desain" class="panel">
<h2>01 · Dampak desain terhadap layanan</h2>
<p>Perbandingan contoh Arunika pada gangguan F1 pukul 17.00–19.00. ENS adalah energi tidak terlayani. Nilai kritis sudah termasuk dalam total.</p>
<div id="comparison"></div><p id="insight"></p>
</section>
<fieldset id="controls" disabled>
<section id="pemulihan" class="panel">
<h2>02 · Model dan jalur pemulihan</h2>
<p>Pilih contoh atau gunakan salinan revisi lokal. Seluruh perubahan berlaku pada draf studi ini.</p>
<div class="fields">
${select('design','Desain aktif',[['A','A · Eksisting'],['B','B · Penguatan F1'],['C','C · Suplai cadangan']])}
${select('trip','Aset lepas')}
${number('start','Mulai (jam profil)',17,.25)}
${number('duration','Durasi (menit)',120,15)}
</div>
<p id="basis"></p>
<details><summary>Rating dan impedansi desain</summary><div id="branch-settings" class="fields"></div></details>
<label><input type="checkbox" id="backup">Aktifkan jalur cadangan S2 → TIE</label>
<div id="standby"><div class="fields">
${select('receiving','Bus penerima')}${select('dependency','Ketergantungan S2')}
${number('delay','Tunda (menit)',15,15)}${number('sourceMVA','S2 (MVA)',25)}
${number('ratingMVA','TIE (MVA)',25)}${number('rOhm','R TIE (Ω)',.1)}${number('xOhm','X TIE (Ω)',.2)}
${number('priorMW','Beban awal (MW)',0)}${number('priorMvar','Beban awal (MVAr)',0)}
</div>
<label><input id="critical-only" type="checkbox" checked>Prioritaskan hanya kelompok kritis</label>
<label>Interval S2 tidak tersedia (indeks 0–95, misalnya 68,70–72)<input id="unavailable" placeholder="Kosong jika selalu tersedia"></label>
</div>
<div id="preview"></div><div class="actions"><button id="simulate" class="primary">Hitung pemulihan</button><button id="save-design">Simpan salinan desain</button></div>
</section>
<section class="panel" id="sapuan">
<h2>03 · Screening N-1</h2>
<p id="scope"></p>
<div class="fields"><label>Kecualikan aset (ID dipisah koma)<input id="exclude"></label><label>Alasan pengecualian<input id="why" maxlength="120"></label></div>
<button class="primary" id="scan">Uji seluruh waktu mulai</button>
</section>
<section class="panel" id="kapasitas">
<h2>04 · Kapasitas tambahan</h2>
<p>Cari rentang yang memenuhi kriteria simulasi. Beban dan PLTS dinyatakan dalam MW, EV dalam unit charger. Kewajiban proyek dinilai secara terpisah.</p>
<div class="fields">
${select('mode','Jenis tambahan',[['load','Beban'],['pv','PLTS'],['ev','EV']])}
${select('bus','Bus tujuan')}
${select('scope-mode','Cakupan kapasitas',[['normal','Normal 24 jam'],['window','Normal + N-1 jendela'],['sweep','Normal + N-1 sepanjang hari']])}
${number('min','Minimum',0)}${number('max','Maksimum',6)}${number('step','Langkah',.1)}
${number('from','Aktif mulai (jam)',9,.25)}${number('to','Sampai (jam)',21,.25)}${number('pf','Faktor daya',.95)}
<label id="q-direction">Arah Q beban<select id="reactive"><option value="inductive">Induktif (+)</option><option value="capacitive">Kapasitif (−)</option></select></label>
</div>
<div id="solar-settings" hidden>
<div class="fields">${number('exportMW','Batas ekspor (MW)',1000)}${number('curtailMWh','Maks. dipangkas (MWh)',0)}</div>
<label><input type="checkbox" id="leading">Q negatif pada injeksi</label>
<label><input type="checkbox" id="curtail">Pangkas produksi untuk membatasi ekspor</label>
</div>
<div id="ev-settings" hidden><div class="fields">
${select('charger','Charger (kW)',[[7,7],[22,22],[50,50]])}
${number('kWh','kWh per EV',88)}${number('simultaneous','Simultanitas (0–1)',1)}
</div><label><input type="checkbox" id="managed">Jadwalkan saat beban rendah</label>
<p>Bandingkan kedua jadwal pada energi dan waktu keberangkatan yang sama. Simpan masing-masing hasil di arsip.</p></div>
<details><summary>Profil tambahan CSV</summary>
<p>Header timestamp,factor dan 96 baris dengan waktu ISO ber-offset serta faktor 0–1. Profil menggantikan periode aktif beban dan PV. Untuk EV periode sambung tetap berlaku.</p>
<label>Impor profil faktor<input id="extra-profile" type="file" accept=".csv"></label><button id="clear-profile">Gunakan profil bawaan</button><p id="profile-status"></p></details>
<p id="estimate"></p>
<div class="actions"><button id="search" class="primary">Cari kapasitas</button><button id="options">Bandingkan opsi desain</button></div>
<p>Perbandingan memakai kisi normal atau gangguan terpilih untuk draf, contoh dan salinan dengan kebutuhan sama. Nilai maksimum input merupakan target desain.</p><div id="option-results"></div>
</section>
</fieldset>
<div id="progress" hidden><progress id="meter"></progress><button id="cancel">Batalkan studi</button></div>
<p class="feedback" role="status" id="progress-status"></p>
<section id="hasil" class="panel" hidden>
<h2 tabindex="-1" id="result-heading">Hasil studi</h2>
<p id="identity"></p><p id="decision"></p><p id="summary"></p><div id="specifics" class="actions"></div>
<div class="actions"><button id="json">Unduh bukti JSON</button><button id="csv">Unduh hasil CSV</button><button id="replay">Jalankan ulang bukti</button></div>
<div id="detail"></div>
<div id="matrix"></div>
<div class="fields">${select('asset-filter','Filter aset')}${select('filter','Filter keputusan',[['','Semua'],['fail','Melanggar'],['pass','Memenuhi'],['unknown','Belum dapat dinilai']])}</div>
<div id="results"></div></section>
<section id="bukti" class="panel"><h2>05 · Arsip di perangkat</h2>
<p>Buka snapshot tanpa menghitung ulang. Replay menghasilkan paket baru. Simpan JSON untuk memindahkan bukti ke perangkat lain.</p>
<label>Impor paket studi JSON<input id="read-package" type="file" accept=".json"></label><div id="archive"></div>
<div id="paired"></div></section></div>`;

export const methodologyP3=`<section class="panel" id="metode-p3"><h2>Penerimaan, pemulihan dan kapasitas</h2>
<p>Perhitungan, kriteria pilihan dan penerimaan proyek adalah keputusan terpisah. Versi wajib menyimpan sumber, batas, aset, jendela dan bukti. Pelanggaran yang terukur tetap mengikat. Kekurangan bukti menghasilkan “Belum dapat dinilai”. Nol interval sah berarti nilai kosong. Cakupan parsial hanya memberi subtotal.</p>
<p>Contoh A memakai F1 26 MVA, B memperkuat F1 menjadi 40 MVA dengan R/X 0,07/0,15 Ω, dan C menambah S2 dan TIE 25 MVA dengan R/X 0,10/0,20 Ω. Perhitungan radial seimbang berjarak 15 menit. Satu kelompok terpilih di bus yang kehilangan suplai bisa dilayani sebagai komponen terpisah setelah jeda. Seluruh beban lain tetap pada jalur asal. Uji ulang tegangan, arus dan batas MVA sumber termasuk beban awal. Transfer ditolak bila batas dilanggar. ENS adalah integral selisih kebutuhan dan layanan.</p>
<p>Screening menjalankan satu gangguan cabang aktif per kasus pada interval [awal, akhir). Untuk durasi d interval tersedia 97−d waktu mulai tanpa melintasi hari. TIE siaga dinilai melalui ketersediaan cadangan. ENS antarkasus tidak dijumlahkan. Hasil tidak memprediksi keandalan tahunan atau transien.</p>
<p>Kapasitas dicari pada semua titik kisi hingga 501 kandidat tanpa asumsi monoton. Profil 96 titik dikalikan kapasitas dan Q dihitung dari faktor daya. PLTS mengurangi P neto di bus bertegangan. Ekspor bernilai positif ke luar sumber. Pemangkasan memakai pencarian bagi dua daya injeksi untuk batas ekspor, lalu aliran daya dihitung kembali. EV langsung memakai interval paling awal, sedangkan jadwal terkelola mendahulukan beban dasar terendah dengan batas daya dan energi yang sama. Strategi ini tidak menjamin optimum global.</p>
<p>Hasil memakai data sintetis kecuali pengguna memasukkan profil sendiri. Bukti pengukuran terikat pada kasus dan revisi asal. Kalibrasi lapangan, kemampuan manuver, proteksi, dan dinamika subinterval belum divalidasi.</p>
<a href="/workspace/perencanaan/">Uji desain Arunika</a></section>`;
