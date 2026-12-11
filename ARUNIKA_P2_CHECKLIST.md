# Checklist penerimaan P2 Arunika

Gunakan bersama [rencana implementasi P2](ARUNIKA_P2_IMPLEMENTATION_PLAN.md). Centang setelah bukti tersedia. Simpan log dan contoh sintetis di `qa/arunika-p2/`, dengan folder `baseline/`, `candidate/`, dan `production/`. Rekam SHA aplikasi, versi solver/evaluator, identitas basis, versi rencana, ID kasus, dan hasil aktual bila relevan. Perbaiki kegagalan dan ulangi tes yang bergantung padanya sebelum lanjut ke gate berikutnya.

**Verifikasi kandidat.** Baseline publik d005cc4 menyimpan ekspor P1 asli dan lolos 30 tes. Kandidat P2 lolos 35 tes, termasuk empat snapshot OpenDSS, regresi browser P0/P1, pengujian paket lintas versi, kuota penyimpanan dengan pemulihan lewat ekspor, serta screening 79 cabang dan 96 interval. Bukti ada di `qa/arunika-p2/baseline/` dan `qa/arunika-p2/candidate/`.

**Verifikasi produksi.** Pada 2026-12-11 07:51:08 +07:00 WIB, domain publik melayani commit aplikasi 46f7cb3eae46578f3e74b0d4f19be1957adf76a4 pada deployment 4126a105-716f-4e78-9c30-d9233ad3badb. Enam berkas cocok byte demi byte. Lima halaman HTML cocok setelah satu beacon Cloudflare Web Analytics yang ditambahkan di edge dikeluarkan. Smoke P2, workspace P0/P1, delapan studi bawaan, kampanye, dan checkpoint mikrogrid lulus. Paket review dapat dibuka di profil bersih dan mempertahankan hash. Pemulihan tidak diperlukan. Bukti ada di qa/arunika-p2/production/.

| Bukti | Artefak minimum |
| --- | --- |
| Baseline | Manifest publik, deployment sehat, angka fixture, ekspor asli P1, dan log suite yang sudah tersedia |
| Kriteria dan arsip | Contoh rencana, hasil per aturan, paket utuh, pembuktian buka lintas versi, dan laporan impor atau migrasi |
| Screening N-1 | Daftar cakupan/kasus, tabel hasil, pembanding run tunggal, pengecualian, kasus belum dinilai, dan pengukuran respons UI |
| Pengukuran | CSV sintetis lengkap dan parsial, preview, pasangan sampel, hasil residual, dan status pengukuran wajib |
| Kandidat dan produksi | Manifest checksum, log unit/browser, bukti privasi, hasil smoke publik, SHA, ID deployment, dan waktu WIB |

## Fase 0 · Baseline dan persiapan

- [x] **0.1** Baca aturan repo, [README](README.md), [checklist P0/P1](ARUNIKA_WORKSPACE_CHECKLIST.md), dan rencana P2. Catat working tree dan perubahan pengguna, SHA `HEAD` serta `origin/main`, dan cara menjaga perubahan setempat selama eksekusi.
- [x] **0.2** Baca `/release.json` di domain publik. Rekam SHA, Common Engine, versi solver proyek, Cloudflare Pages project dan ID deployment sehat, serta jalur pemulihan yang berlaku.
- [x] **0.3** Reproduksi 14 MW dengan cap 4 MW, penguatan F1 14 MW pada operasi normal, dan pelepasan F1 selama dua jam. Rekam aktual per kriteria, cakupan interval, dan selisih dari baseline yang terdokumentasi.
- [x] **0.4** Simpan ekspor asli proyek P1 dengan revisi dan tiga mode, serta ekspor JSON/CSV per run dan berkas studi publik lama yang sah sebagai fixture. Rekam kasus buka ulang proyek P1 serta batas kompatibilitas solver yang aktif.
- [x] **0.5** Jalankan suite unit dan smoke dasar pada baseline. Tetapkan rute dan alur regresi yang akan diulang, termasuk delapan studi bawaan, panduan, kampanye, mikrogrid, dan profil browser bersih.

## Fase 1 · Kriteria penerimaan

- [x] **1.1** Workspace menampilkan templat kriteria P1 dengan ID, sumber, versi, keluarga uji, metrik, satuan, cakupan dan nilai batas yang bisa diperiksa.
- [x] **1.2** Simpan rencana membuat versi baru. Ubah ambang, periode, sumber bukti, atau definisi beban kritis. Bukti lama tetap menunjukkan rencana dan basis aslinya.
- [x] **1.3** Form dan evaluator menolak operator, metrik, unit, agregasi, cakupan, atau jendela yang tidak sesuai. Cek batas inklusif, unit kanonik, dan keputusan dari nilai sebelum pembulatan.
- [x] **1.4** Dalam kelompok uji, aturan berlabel Simulasi, Pengukuran, atau Keduanya. Nilai, margin, aset, timestamp, cakupan dan status masing-masing sumber bisa diperiksa dari temuan.
- [x] **1.5** Simulasikan aset/observasi yang hilang, interval tidak konvergen, dan kasus dengan pelanggaran sekaligus data belum lengkap. Tampilkan status dan alasan per aturan. Uji bahwa keputusan agregat tidak memberi **Memenuhi** ketika bukti wajib belum lengkap.
- [x] **1.6** Kondisi bus bertegangan dan terisolasi dapat dibedakan. Cek aturan tegangan terarah ke bus yang terisolasi, ENS untuk beban yang terputus, dan bahwa nilai yang tidak tersedia tetap kosong dengan alasan.
- [x] **1.7** Uji perubahan permintaan 14→4 MW, perubahan versi kriteria, jendela, daftar kasus dan konteks pengukuran. Guard pembandingan menampilkan **Tidak setara** pada perbedaan yang relevan di UI, mesin, dan ekspor. Pengurutan ulang input kanonik dengan isi setara mempertahankan identitas.

## Fase 2 · Arsip bukti

- [x] **2.1** Arsip P2 berisi manifest, versi aplikasi/solver/evaluator, model dan basis, versi aturan, kasus, skenario, cakupan, input observasi yang digunakan beserta sumbernya, hasil per kriteria, serta hash rekaman.
- [x] **2.2** Ekspor JSON utuh dan CSV ringkas cocok dengan angka serta status di UI. Uji pembulatan tampilan, satuan, identitas, dan penanganan teks yang diawali formula spreadsheet.
- [x] **2.3** Buka file utuh pada profil browser bersih. Telusuri hasil ke batas, kondisi, aset, waktu, dan bukti. Pembukaan arsip menampilkan snapshot dan berfungsi tanpa replay.
- [x] **2.4** Gunakan fixture snapshot dari solver/evaluator lain yang valid. Arsip asli tetap terbaca, berlabel versi asal, dan tidak berubah setelah replay. Replay membuat run dengan ID dan versi sendiri, serta hubungan ke sumber.
- [x] **2.5** Buka proyek P1 yang sah dan jalankan ulang skenario yang kompatibel. Tampilkan ringkasan historis yang dikenali dengan status verifikasi yang benar bila solver lama tidak tersedia. Uji lagi impor bukti studi publik lama.
- [x] **2.6** Uji skema tak dikenal, hash tidak cocok, struktur rusak, referensi putus dan batas ukuran. Validasi atau kegagalan ekspor/impor memberi pesan yang bisa ditindaklanjuti dan tidak menimpa proyek yang sedang aktif.
- [x] **2.7** Cek salinan impor, reload, dua tab, quota failure, dan pembatalan. Referensi asal tetap dapat ditelusuri dan tidak ada simpan parsial. Paket batch tidak menggandakan semua baris aset/interval untuk semua kasus.

## Fase 3 · Screening N-1

- [x] **3.1** Preview menunjukkan kasus normal terpisah, semua feeder/trafo aktif yang dinilai, jendela `[mulai, selesai)`, pengecualian beserta alasan, dan batas lingkup sumber tunggal.
- [x] **3.2** Untuk setiap kasus, hanya satu aset dibuka, kebutuhan tetap mengikuti profil, dan aset pulih di interval akhir jendela. Hasil menyebut nilai normal dan kondisi gangguan sesuai cakupan.
- [x] **3.3** Cocokkan keluaran minimal satu feeder dan satu trafo dengan run gangguan tunggal P1 identik. Kasus F1 Arunika 17.00–19.00 mencakup delapan interval dengan ENS 68 MWh dan ENS kritis 40 MWh, serta pembagian kota 40 MWh dan pabrik 28 MWh.
- [x] **3.4** Lihat hasil batch per aset dengan kasus pembatas, ENS total/kritis, waktu, pembebanan dan tegangan. Temuan membuka tabel dan diagram untuk revisi dan interval yang tepat. Urutan kasus deterministik saat run diulang.
- [x] **3.5** Jalankan dua revisi dengan satu basis, set kriteria dan jendela. Tambah, hapus atau ubah definisi satu aset uji pada fixture terpisah. Pasangan yang sah tetap terlihat, aset tak berpasangan diberi alasan, dan perbandingan agregat ditahan ketika cakupan berbeda.
- [x] **3.6** Uji pengecualian, solve gagal, aset tanpa penghuni, dan batch dibatalkan. Jumlah kasus selesai, dikecualikan, dibatalkan, memenuhi, melanggar dan belum dinilai konsisten. Kasus parsial dapat diekspor dengan statusnya.
- [x] **3.7** Jalankan fixture mendekati batas 79 cabang dan 96 interval. Catat durasi dan memori pada profil QA yang disebutkan. UI tetap responsif, aksi batal bekerja, dan hasil parsial tidak dianggap hasil lengkap.

## Fase 4 · Pembandingan pengukuran

- [x] **4.1** Sediakan unduhan format CSV, pilihan kasus/revisi, label instrumen atau rujukan sumber, dan klasifikasi sintetis/lapangan. Preview memperlihatkan metrik, aset, satuan, waktu, baris bermasalah, dan cakupan sebelum simpan.
- [x] **4.2** Normalisasi tegangan line-to-line RMS dari V/kV dan arus cabang RMS ekuivalen dari A/kA. Gunakan basis tegangan revisi untuk konversi p.u. Cek timestamp ber-offset berbeda untuk interval yang sama.
- [x] **4.3** Uji duplikat setelah normalisasi, nilai nonnumerik/nonhingga, salah ID atau tipe aset, unit salah, waktu di luar grid/horizon, dan baris berlebihan. Kesalahan menjelaskan baris spesifik. Berkas yang gagal tidak mengganti data sebelumnya.
- [x] **4.4** Uji dataset lengkap dengan kesesuaian yang memenuhi dan melanggar toleransi serta dataset tanpa toleransi. Cek residual bertanda, nilai absolut, bias, MAE, selisih maksimum, waktu pembatas, dan laporan cakupan.
- [x] **4.5** Uji sebagian sampel hilang, nol sampel, dan observasi pada interval tanpa hasil solver, termasuk bus terisolasi. Pengukuran wajib tetap **Belum dapat dinilai** jika cakupan yang kurang belum membuktikan pelanggaran. Keputusan simulasi dan hasil pengukuran dapat diperiksa masing-masing.
- [x] **4.6** Ganti dataset pengukuran lalu ulangi. Hash pengukuran dan evaluasinya berubah, sedangkan profil P/Q, revisi model, dan hash basis listrik identik. Bukti lama masih menunjuk dataset asal.
- [x] **4.7** Pantau jaringan browser saat preview, simpan, run, reload, dan ekspor. Nama proyek, ID aset pengguna, CSV, nilai pengukuran, dan isi paket tetap lokal. Contoh publik dan bukti QA memakai data sintetis.

## Fase 5 · Kualitas kandidat rilis

- [x] **5.1** Tambah tes deterministik untuk aturan, integritas arsip, batch dan pasangan observasi. Jalankan `npm test`, termasuk empat snapshot OpenDSS dan kasus dua bus analitis. Rekam versi solver dan skema pada log.
- [x] **5.2** Jalankan matriks [kasus penerimaan di rencana](ARUNIKA_P2_IMPLEMENTATION_PLAN.md#fase-5--matriks-penerimaan-kandidat). Verifikasi keputusan normal **Memenuhi**, gangguan **Melanggar**, dan verifikasi pengukuran wajib yang hilang **Belum dapat dinilai**, masing-masing dengan bukti yang bisa dibuka ulang.
- [x] **5.3** Browser QA melalui entry point biasa mencakup desktop dan 360/390 px, keyboard, gangguan pemuatan, status kosong dan kegagalan simpan, konflik dua tab, dan mode tanpa WebGL.
- [x] **5.4** Jalankan suite P2 dan suite yang sudah ada, `test:workspace`, `test:engineering`, `test:analytics`, dan `test:browser` sesuai konfigurasi preview. Cek studi lama, analitik, kampanye dan reload checkpoint mikrogrid.
- [x] **5.5** Metodologi publik menjelaskan cakupan screening, definisi waktu serta unit, aturan penerimaan, asal nilai terukur dan simulasi, status kalibrasi, serta bukti arsip. Periksa sitemap dan tautan dari launcher/studi P1.
- [x] **5.6** Bangun dari SHA target dengan `SMARTGRID_RELEASE_SHA`. Simpan manifest path dan SHA-256 seluruh artefak `dist/`, daftar rute, tes browser terhadap artefak yang sama, dan log hasil. Setiap perubahan pada kandidat setelah verifikasi mengharuskan build, manifest dan tes terdampak diulang.

## Fase 6 · Deploy dan smoke produksi

- [x] **6.1** Masukkan kandidat melalui jalur repo yang berlaku dan konfirmasi SHA aplikasi di `origin/main`. Cocokkan manifest dan bukti kandidat. Rekam ulang ID deployment sehat yang benar segera sebelum upload.
- [x] **6.2** Unggah `dist/` yang teruji sebagai rilis produksi Cloudflare Pages `smartgridtwin-com` pada branch `main` dengan SHA tepat. Tunggu status sehat dan simpan receipt deployment.
- [x] **6.3** Pada domain publik, verifikasi SHA dan Common Engine di `/release.json`, versi solver/evaluator pada paket, checksum berkas representatif, serta rute workspace, metodologi dan studi. Rekam waktu WIB.
- [x] **6.4** Smoke di browser bersih dari domain publik mencakup studi P0 14→4 MW, normal P2, screening N-1 dengan temuan F1, dataset lengkap dan data wajib hilang, buka ulang paket P2, dan impor proyek P1. Simpan screenshot, laporan, serta ekspor sintetis.
- [x] **6.5** Ulangi pemeriksaan rute dan alur lama yang kritis, termasuk studi bawaan, kampanye dan checkpoint mikrogrid. Konfirmasi privasi data proyek pada QA publik.
- [x] **6.6** Jika ditemukan regresi nyata, dokumentasikan diagnosis dan lakukan pemulihan ke deployment sehat bila diperlukan. Buktikan verifikasi setelah pemulihan, perbaiki kandidat, deploy lagi, dan ulangi smoke. Bila rilis sehat sejak awal, catat identitas target pemulihan dan status rilis sehat.
- [x] **6.7** Serah terima mencatat SHA publik, deployment, versi mesin dan skema, waktu WIB, bukti numerik, paket reviewer, hasil smoke, serta batas model. Goal selesai setelah deployment P2 aktif dan semua gate produksi lulus.
