# Arunika P3.1 dan P4 · Rencana implementasi SmartGridTwin

**Siap dieksekusi saat Goal berikutnya dimulai** · 12 Desember 2026 WIB · [Checklist 150 butir](ARUNIKA_P4_CHECKLIST.md) · [Panduan eksekusi](ARUNIKA_P4_GOAL.md)

## 1. Keputusan yang harus bisa dibuat

Seorang perencana membuka Arunika, mengusulkan penambahan 3,3 MW, PLTS dan 168 charger, memeriksa aset serta waktu yang melanggar, membandingkan perbaikan pada kebutuhan yang sama, menguji pemulihan saat gangguan dan menyerahkan laporan yang dapat dibuka pemeriksa lain. Hasil yang benar boleh berupa penolakan usulan. Rilis lulus bila produk menjelaskan keputusan itu secara benar dan bukti dapat diperiksa ulang.

| Urutan | Keluaran yang membuka fase berikut | Cakupan |
|---|---|---:|
| 0 · Acuan | Reproduksi sebelum perubahan, data kontrol, rencana pemulihan | 8 |
| I · P3.1 | Tujuh temuan diaudit satu per satu, kontrol koreksi dan migrasi | 18 |
| A · P4A | Satu usulan tersimpan, pencarian gabungan, semua pembatas, alternatif setara | 22 |
| B · P4B | Pemulihan beberapa kelompok, garis waktu, alternatif D/E/F dan ketahanan | 22 |
| C · P4C | Validasi, register temuan, uji ulang dan laporan keputusan | 24 |
| H · P4H | Beranda interaktif, akses ke studi yang sama, metodologi dan pencarian | 14 |
| Q · Kandidat | Regresi lintas versi, privasi, stabilitas dan bukti pada artefak final | 14 |
| R · Rilis | Integrasi main, publikasi Cloudflare Pages dan identitas publik | 8 |
| S · Produksi | Smoke pada domain kanonik, verifikasi dan penutupan | 20 |

Urutan dependensi **0 → I → A → B → C → H → Q → R → S**. Bangun komponen bersama ketika pertama dibutuhkan, lalu lengkapi alur pada fase pemiliknya. Uji pada akhir tiap fase dan ulangi kasus wajib di kandidat final. Default satu rilis aplikasi terpadu. Semua keputusan baru tentang desain D–F, toleransi QA, contoh biaya, statistik dan batas komputasi di bawah merupakan spesifikasi produk sintetis yang dapat diverifikasi. Pisahkan dari persyaratan lapangan yang harus disediakan pemilik proyek.

### Acuan yang dibekukan

Audit produksi 12 Desember 2026 memakai aplikasi `4faaefff81e1139a82e00999b0c497d1e89f1694`, Common Engine 0.3.0 dan solver radial-balanced/1.0.0. HEAD dokumentasi dan tes saat rencana ditulis `7123faaca2ee390b50b0cdf5fae8925a7c1ee712`. Ini titik pembanding historis. Cek ulang [manifest publik](https://smartgridtwin.com/release.json), main dan deployment aktif saat eksekusi.

Acuan lokal yang diabaikan Git berada di `qa/arunika-post-p3-audit/`. Baca AUDIT.md, checked.json, opendss.json, reference.py, ZIP Arunika-Audit-P4-20261212.zip (SHA-256 `892930b108f22f49829bd3847b1594f8c269c9f80e7d6a4ac29a4169a697a67f`) dan 30 pasangan JSON/CSV. Salin hanya data sintetis yang diperlukan. Jika folder tidak ikut checkout, bangun ulang dari commit aplikasi di atas memakai spesifikasi berikut dan [acuan P3](ARUNIKA_P3_IMPLEMENTATION_PLAN.md). Tandai hasil rekonstruksi. Bekukan input dan keluaran referensi independen minimal dalam tes repo agar CI baru tidak bergantung pada folder qa, Python atau repo lain.

## 2. Kontrak lintas fase

**Ruang kerja.** Pertahankan `/workspace/`, `/workspace/arunika/`, `/workspace/perencanaan/`, studi lama dan tautan #A, #B, #C, #pemulihan, #sapuan, #kapasitas, #bukti. Tambahkan navigasi konsisten Ringkasan → Model & aset → Alternatif → Studi → Temuan → Validasi → Laporan. Pilih proyek, revisi, usulan dan hasil aktif sekali. Setiap panel memperlihatkan konteks, status simpan, mode contoh atau arsip, periode, zona, kriteria wajib dan peringatan bila kedaluwarsa. Klik aset membuka diagram satu garis, waktu terkait, kriteria dan bukti. Tanpa WebGL tetap ada tabel dan navigasi keyboard.

**Identitas.** Satu pemilik data proyek di penyimpanan lokal. Tautkan arsip P3 dengan referensi yang dapat diekspor, hindari dua salinan aktif yang dapat saling menimpa. ID stabil untuk proyek, induk revisi, aset dan fungsi, kelompok, usulan, profil, opsi, kasus, tahap, persyaratan, dataset, hasil, temuan dan keputusan. Revisi terbit bersifat tetap. Penyuntingan membuat draf, simpan membuat turunan beserta alasan dan hash. Impor membuat salinan dengan asal tercatat. Simpan dan ekspor secara atomik atau jelaskan kondisi belum tersimpan.

**Bukti.** Versikan skema proyek, paket studi, laporan, solver, evaluator dan kebijakan. Kanonisasi ID dan satuan, urutkan himpunan tanpa mengubah urutan waktu. Simpan hash terpisah untuk kebutuhan dasar, tambahan, target layanan, model, sumber/dependensi, kendala, aturan, observasi, jadwal dan hasil. Setiap eksekusi memuat build, waktu, ID baru dan asal replay. Snapshot historis terbaca dengan arti aslinya. Replay menggunakan evaluator yang dinyatakan, memuat selisih dan penjelasan perubahan versi. SHA-256 memeriksa integritas konten. Ia tidak membuktikan identitas pemeriksa atau keaslian alat ukur.

**Keputusan.** Tampilkan terpisah cakupan hitung, kelayakan listrik, pemenuhan layanan, kelayakan target yang tepat, kepatuhan studi pilihan, penerimaan proyek dan status bukti lapangan. Satu pelanggaran sah menghasilkan FAIL walau ada bagian hilang. Tanpa pelanggaran sah, kewajiban hilang, data invalid, kasus dikecualikan, status usang, hasil parsial atau ketidakpastian yang mencegah keputusan menghasilkan UNKNOWN untuk lingkup terdampak. PASS memerlukan semua syarat yang berlaku terpenuhi. Bedakan tidak berlaku beserta alasan dari tidak diketahui. Pertahankan P2.1 terhadap penghapusan atau pelonggaran aturan. Pencarian teknis saja tidak dapat meluluskan proyek. Uji ulang usulan terpilih pada seluruh baseline wajib. Tampilkan status ringkas dan alasan yang sama di UI, tabel, unduhan dan laporan.

**Arsitektur.** Gunakan modul perhitungan murni bersama UI dan tes. Titik awal adalah `engineering/capacity.mjs`, `planning*.mjs`, `project-*.mjs`, `radial.mjs`, `restoration.mjs`, `sweep.mjs`, `acceptance.mjs`, `review-*.mjs`, `engineering/site.mjs`, `index.html`, `home.css`, `tools/build-site.mjs` dan suite `test/`, `tests/`. Pecah modul bila perlu. Gunakan worker atau tugas bertahap yang dapat dibatalkan. Jangan membuat mesin hitung kedua di beranda atau laporan.

## 3. P3.1 · Perbaikan keputusan

| ID audit | Bukti awal dan risiko | Kontrak setelah perbaikan |
|---|---|---|
| F01 | nonaligned vs aligned. Target 3,4, langkah 0,3 berakhir 3,3. Tabel memakai baris terakhir. | Evaluasi target persis sebagai kandidat khusus bila belum ada. Pisahkan kisi dan target, deduplikasi bila sama, tampilkan jumlah, langkah, unit dan margin. Jika batas 501 dilampaui, tolak dengan pesan atau hitung target terpisah dengan jumlah nyata. Tanpa bukti persis, jangan simpulkan target atau rating minimum. |
| F02 | load, loadAfterPV, loadReset. Opsi leading PLTS mengubah beban dari 3,3 ke 4 MW. | Sanitasi input saat pindah mode, panggil solver, impor, salin dan replay. Hanya parameter aktif berpengaruh. Isolasi memori tiap mode. Tampilkan PF serta arah dan nilai Q. Uji PF 0,95, PF 1 dan kontrol Q bertanda eksplisit. Pertahankan snapshot lama dan beri peringatan bila input tersembunyi dahulu relevan. |
| F03 | stale.png. Tabel lama dan tombol salin tetap aktif setelah edit. | Bandingkan hash input aktif dengan hash run untuk seluruh panel. Beri label historis, hentikan tindakan atas hasil sebagai draf baru, tangani perubahan hash navigasi dan balapan hasil async. Arsip asli tetap bisa diunduh. |
| F04 | noDemand. 96 faktor nol memberi label setidaknya 100 MW. | Tahan klaim batas bila tidak ada paparan nyata. Tampilkan nominal, puncak efektif, energi, interval aktif dan sebab. Pisahkan kontrol x=0 sah, profil kosong, ekspor dibatasi, PV dipangkas penuh dan EV defisit. |
| F05 | copiedB. Salin jaringan masih meminta 34 MW. | Pisahkan “Salin jaringan” dan “Simpan usulan lengkap”. Simpan lapisan berikut target, jadwal dan kebijakan. Setelah reload hasil kedua meminta 37,3 MW pada 17.00, tanpa menghitung tambahan dua kali. Sediakan kontrak minimal ini di I dan perluas ke banyak lapisan di A. |
| F06 | evDeficit. Satu EV 7 kW × 4 jam hanya 28 dari 88 kWh. | Tampilkan jaringan memenuhi, ENS jaringan 0 MWh, defisit EV 60 kWh, kandidat gagal. Kontrol 22 kW memenuhi 88 kWh. Nyatakan satuan per metrik. |
| F07 | scanC. Judul ENS maksimum merujuk kasus kritis. | Tautan dan waktu terpisah per ekstrem. ENS 33 MWh, F1 17.00, 18 kasus seri. Kritis 5 MWh, F-KOTA 17.00, 48 seri. Urut waktu lalu ID. Jelaskan perbedaan jumlah kasus selesai dan cakupan loading. |

Uji satu sebab pada satu waktu dan satu kontrol koreksi. Simpan jejak UI serta ekspor. Untuk tindakan yang harus ditolak sebelum run, rekam alasan, kontrol nonaktif dan hash arsip terakhir tidak berubah. Jangan membuat ekspor sukses fiktif.

## 4. P4A · Satu usulan, semua batas

**Kebutuhan dan penawaran.** Gunakan profil bawaan 11 Desember 2026 WIB, 96 interval 15 menit, model seimbang 20 kV. Satu usulan terdiri dari basis asli dan daftar tambahan pada satu atau beberapa bus. Tiap lapisan menyimpan ID, jenis, lokasi, asal profil, faktor per interval atau P/Q, arah Q, jam aktif, grup layanan dan kebijakan. Beban positif mengonsumsi. PLTS mengurangi permintaan neto dengan P/Q terpakai. Kebutuhan bruto dipertahankan. Pembedaan antara kurva CSV yang mengganti jam aktif dan jendela sambung EV harus eksplisit. Impor tervalidasi tanpa mengganti draf bila gagal.

Untuk EV simpan jumlah, kW, kWh per kendaraan, simultanitas, waktu datang dan tenggat. Bandingkan langsung dan terkelola pada energi dan batas daya sama. Laporkan energi disalurkan, tersisa dan defisit tenggat dari layanan aktual. Hindari hitung ganda ENS dan defisit. Paket 88 kWh pada 22 kW selama empat jam tidak punya kelonggaran waktu. Uji tambahan 44 kWh dalam jendela lebih panjang untuk pergeseran. Untuk PLTS simpan daya tersedia, terpakai, pembatasan ekspor di titik yang dinyatakan, pemangkasan dan aliran balik per cabang. Jangan memberi kredit sumber pembentuk jaringan kepada PV biasa.

**Enumerasi.** Tetapkan satu variabel yang disapu dengan lapisan lain tetap, atau daftar kombinasi eksplisit. Dukung permintaan gabungan tetap tanpa pencarian. Hitung kondisi dasar dan semua titik, termasuk target, tanpa asumsi monoton. Pratinjau jumlah kasus serta batas komputasi. Terapkan batas yang terdokumentasi sebelum memulai. Tampilkan rentang terpisah, maksimum diskret hanya jika terdukung, kandidat pertama gagal, opsi belum diuji, dan batas bawah ketika seluruh kisi lulus. Uji normal, normal + N-1 jendela dan normal + sapuan. Cache hanya pada identitas keadaan yang sama.

**Semua pelanggaran.** Simpan untuk setiap kasus dan interval seluruh aset yang melanggar, termasuk yang seri, arah, nilai mentah, satuan, ambang, margin bertanda, waktu pertama/terburuk, durasi kumulatif dan berkelanjutan, beban terdampak, alasan dan tautan detail. Satu baris per syarat dan kelompok interval berurutan dengan akses ke data mentah. Tampilkan juga pembatas terdekat yang masih lulus. Pertahankan perbedaan nol dan nilai kosong pada cabang terputus. Jangan pakai label MW generik untuk ENS, jumlah unit, durasi, arus atau margin loading.

**Bandingkan alternatif.** Kunci kebutuhan per pelanggan, titik sambung yang disyaratkan, horizon, tenggat, profil asal, aturan, bukti dan cakupan. Strategi jadwal, rating, impedansi, lokasi yang memang menjadi variabel studi dan topologi boleh berbeda dengan perubahan yang diperlihatkan. Pisahkan dampak perubahan kebutuhan dari perbaikan desain. Tahan delta dan pemeringkatan tidak sah. Bandingkan target, sisa kapasitas, ENS, rugi energi, defisit, pemangkasan dan jumlah pelanggaran. Biaya investasi opsional hanya bila nilai, mata uang dan basis harga dari pengguna setara. Tampilkan opsi layak dan pertukaran hasil tanpa klaim optimum global.

### Kontrol numerik wajib

Pada B, T1 dan F1 40 MVA terhubung seri, F-PABRIK 20 MVA. Tambahan di Pabrik 09.00–21.00 PF 0,95 induktif. EV 22 kW, 88 kWh, PF 1, serentak 17.00–21.00. PLTS terpisah 10.00–14.00 PF 1, ekspor tidak mengikat. Batas 100% berdasarkan arus aktual terhadap rating pada tegangan nominal. Gunakan nilai penuh untuk status dan tunjukkan presisi yang cukup dekat ambang.

| Tambahan dalam kondisi normal | Maksimum atau hasil kontrol |
|---|---|
| Tanpa tambahan | T1 dan F1 90,48125% |
| Beban 3,3 lalu 3,4 MW | 99,77544% lalu 100,05844% pada T1 dan F1. Q tambahan 3,4 MW adalah +1,11753 MVAr. Kontrol eksplisit Q negatif memberi 98,41472% |
| PLTS 33 lalu 34 MW AC | 33 memenuhi, 34 gagal F-PABRIK sekitar 103,39735% pukul 10.00 |
| EV 168 lalu 169 | 99,95740% lalu 100,01413% |
| 3,3 MW bersama 3 lalu 4 EV | 99,94465% lalu 100,00106%. Maksimum teruji 3 dari 0–180 |
| 3,3 MW bersama 168 EV | Permintaan puncak 40,996 MW. F-PABRIK 112,91454%, F1 dan T1 masing-masing 109,30733%. ENS normal nol dan jaringan FAIL |
| Rating naik 20%, impedansi sama | Pada 3,4 MW tanpa EV, T1 saja menyisakan F1 100,05844%. Keduanya memberi maksimum 94,82544%. Pada gabungan 168 EV, F-PABRIK saja menyisakan 109,30733%. Ketiganya memberi 94,09545% normal. N-1 ketat tetap gagal, termasuk F-KOTA 40 MWh |

Uji gabungan tiga jenis dengan menambah PLTS 1 MW pada usulan 3,3 MW + 168 EV. Produksi tersedia 4 MWh, nihil pukul 17.00 sehingga pelanggaran sore tetap ada. Uji lagi PV pada bus berbeda. Cocokkan setiap interval dengan penjumlahan P/Q independen. Perubahan rating di atas hanya untuk mengisolasi kendala dalam model sintetis.

## 5. P4B · Pemulihan dan ketahanan

**Batas model.** Pertahankan solver radial seimbang untuk setiap komponen aktif. Representasikan sumber, penghubung, kelompok penerima, prioritas, waktu siap, ketersediaan, beban awal, dependensi, batas MVA, impedansi dan opsi energi terbatas. Tampilkan peta dependensi. Hanya satu sumber pembentuk tegangan per komponen terenergikan. Tolak siklus, rute melalui aset yang gagal, layanan ganda, sumber paralel atau referensi tak dikenal. Kegagalan suplai dan ketidakmampuan menghitung adalah keadaan berbeda. Simpan alasan penolakan per jalur dan beban yang tersisa.

Gunakan batas kejadian pada detik bulat relatif terhadap awal profil. Pecah interval di setiap batas profil, perubahan ketersediaan, awal/akhir gangguan, tunda, perubahan layanan dan habis energi. Event yang berimpit diolah sebagai satu keadaan deterministik tanpa durasi fiktif. Uji ulang rating, arus, P/Q, tegangan dan neraca pada tiap keadaan. Alokasi memakai prioritas yang diumumkan, seri dipecahkan berdasarkan ID. Uji pilihan sebagian kelompok dengan batas yang dikonfigurasi. Jangan memberi kredit transfer gagal. Jadwal berbasis aturan harus menyatakan lingkup pencarian dan alasan pilihan.

Hitung ENS dari integral daya diminta dikurangi terlayani, dikali detik/3.600 untuk MW ke MWh. ENS kritis merupakan bagian dari total. Laporkan per beban daya diminta, dipenuhi dan hilang, awal kehilangan, pulih pertama, pulih berkelanjutan sampai akhir kejadian, jumlah putus ulang dan durasi. Jika hanya sebagian layanan pulih, bedakan dari pulih penuh. Tampilkan pasokan dari tiap sumber, beban awal, rugi, sisa kapasitas dan energi tersimpan. Pisahkan keadaan tidak bertegangan dari gagal konvergen. Terapkan batas daya, efisiensi, SOC awal/akhir/minimal, larangan pengisian dan pelepasan bersamaan serta energi untuk pemulihan SOC. Jangan mengulang energi tersimpan dalam satu kejadian. Setiap kasus independen dimulai dari jejak normal yang tepat.

### Eksperimen kontrol pemulihan

Semua angka di tabel ini untuk gangguan F1 17.00–19.00 pada beban dasar Kota 20 MW PF 0,98 dan Pabrik 14 MW PF 0,95, tanpa ekspansi. Profil sintetis, layanan total 34 MW. Buat D–F sebagai alternatif yang dapat disalin dan diubah. Pertahankan dua kelompok Pabrik 7 + 7 MW sebagai pemetaan layanan ke pelanggan yang sama. Jika pemetaan tidak dapat dibuktikan, tahan perbandingan. D–F di bawah merupakan **target uji yang diusulkan**, belum menjadi hasil produksi.

| Desain | Hipotesis yang harus diuji pada model | Kontrol ENS total / kritis |
|---|---|---|
| A dan B | Tanpa jalur cadangan | 68 / 40 MWh |
| C | S2 dan TIE 25 MVA, 0,10 + j0,20 Ω ke Kota setelah 15 menit | 33 / 5 MWh |
| D | C ditambah sumber independen S3 dan jalur tersendiri ke bus penerima Pabrik, 20 MVA masing-masing, 0,10 + j0,20 Ω. Batas layanan Pabrik 7 MW setelah 15 menit | 20,75 / 5 MWh jika layak. Pengurangan terhadap C 7 × 1,75 = 12,25 MWh |
| E | Sama seperti D, batas layanan Pabrik 14 MW setelah 15 menit | 8,5 / 5 MWh jika layak. Dua kelompok pulih penuh setelah jeda |
| F | E dengan penyimpanan lokal sintetis di bus Kota, mendukung P/Q Kota selama 15 menit pertama lalu digantikan S2. Kebijakan prioritas Kota dan jadwal beban fleksibel tersimpan | 3,5 / 0 MWh jika layak. Defisit awal Pabrik masih melanggar batas ENS total nol |

Untuk uji F gunakan sumber penyimpanan ekuivalen lokal tanpa rugi penghubung di batas bus, 20 MW AC, 25 MVA, energi nominal 10 MWh DC, awal 90%, minimum 20%, efisiensi pelepasan 95%. Kebutuhan 5 MWh AC mengurangi energi DC sebesar 5/0,95. Catat sisa dan kebutuhan isi ulang. Ini satu kejadian dengan SOC awal eksplisit. Tambahkan kontrol negatif daya/energi tidak cukup dan percobaan tambahan dengan jadwal EV fleksibel. Uji kontrol positif E dengan tunda nol sintetis hanya untuk pengujian matematis. Pastikan nol ENS saja tidak otomatis meluluskan proyek.

Untuk C, ulangi penundaan 0 dan 15 menit, gangguan T1 dengan dependensi bersama, serta S2 hilang pada indeks 70–71. Hasil kontrol masing-masing 28/0, 33/5, 68/40 dan 43/15 MWh. Tunda 90 detik memberi 28,5/0,5. Menggandakan rating S2/TIE pada tunda 15 menit tetap memberi 33/5 ketika pemulihan terbatas ke Kota. Uji kontrol P3 dua bus 20 MW dan PF 0,98 beserta contoh kendala listrik asli.

Sapuan pada cabang aktif, durasi delapan interval, tanpa melintasi hari. A/B/C masing-masing 4 × 89 = 356 kasus, 34 memenuhi dan 322 melanggar. B ke C memperbaiki ENS pada 267 pasangan, 89 tetap. Pisahkan kasus siaga, ketergantungan bersama dan variasi ketersediaan dari denominator N-1 utama. Laporkan tambahan atau pengurangan aset pada D–F dan kelompok kasus yang dapat dibandingkan. Jangan menganggap semua konfigurasi selalu 356 kasus.

**Indikator keandalan bersyarat.** Tampilkan menit pelanggan terputus dan energi per kejadian. Tambahkan EENS, SAIFI dan SAIDI indikatif hanya bila tersedia jumlah pelanggan unik, total pelanggan tercakup, frekuensi kejadian per tahun, bobot waktu mulai, definisi interupsi dan durasi yang didukung. Hitung ekspektasi per keluarga kejadian dengan bobot ternormalisasi, lalu kalikan frekuensi. Untuk SAIFI bagi jumlah interupsi pelanggan tertimbang dengan total pelanggan, untuk SAIDI gunakan durasi pelanggan tertimbang. Jangan menjumlahkan semua waktu mulai sebagai kejadian tahunan. Tampilkan asumsi, unit dan sensitivitas. Tidak ada frekuensi vendor bawaan.

### Cek analitis sebelum implementasi

Untuk setiap jalur cadangan di atas, gunakan sumber kaku 20 kV, beban konstan terima P + jQ, tanpa beban awal, tanpa shunt. Dengan satuan MW, MVAr, kV dan Ω, tetapkan b = 20² − 2(PR + QX), c = (P² + Q²)(R² + X²). Kuadrat tegangan terima V² adalah akar tinggi (b + √(b² − 4c))/2. Arus A = 1.000 √[(P² + Q²)/(3V²)]. Gunakan hasil berikut untuk membedakan ketersediaan energi dari kelayakan listrik tiap jalur. Ini hitungan dua bus yang perlu dibandingkan lagi dengan implementasi.

| Jalur saat transfer | Tegangan terima p.u. | Arus A | Loading | Pasokan sumber MVA |
|---|---:|---:|---:|---:|
| Kota 20 MW, PF 0,98 | 0,99287804 | 593,35881 | 82,21821% | 20,55455 |
| Pabrik 7 MW, PF 0,95 | 0,99708683 | 213,32946 | 36,94975% | 7,38995 |
| Pabrik 14 MW, PF 0,95 | 0,99414775 | 427,92028 | 74,11797% | 14,82359 |

## 6. P4C · Bukti, validasi, tindakan dan laporan

**Pengukuran.** Pertahankan CSV lama `timestamp,asset_id,metric,value,unit`. Tambahkan P aktif, Q reaktif bertanda dan status diskret dengan jenis aset, arah dan titik ukur jelas. Nyatakan kW/MW, kvar/MVAr, V/kV, A/kA serta nilai status yang diterima. Catat ID alat, sumber, revisi, waktu, zona, resolusi, ketidakpastian, masa kalibrasi bila diwajibkan dan asal sintetis/lapangan. Tabel analog tetap berpasangan dengan waktu profil yang sah. Event status memakai waktu per detik di alur terpisah. Jangan melakukan interpolasi tersembunyi. Tangani unit, offset, identitas salah, duplikat dan data bertentangan. Simpan hash sumber asli dan versi ternormalisasi, aturan penggunaan dan alasan penolakan.

**Validation Lab.** Per aset, kasus, kanal dan satuan tampilkan n diharapkan, tersedia, dapat dipasangkan, ditolak, hilang, bias, MAE, RMSE, maksimum absolut beserta jam, R² bila terdefinisi, tabel residual dan grafik. Residual = terukur − simulasi. R² = 1 − SSE/SST terhadap rerata terukur. Varians nol atau n kurang dari dua membuat R² kosong. Status diskret memakai kecocokan, transisi hilang, beda waktu dan batas resolusi. Satu pelanggaran sah tidak hilang karena celah lain.

**Kalibrasi terbatas.** Tawarkan minimal faktor skala beban P/Q dan satu faktor impedansi dengan rentang, langkah, fungsi objektif berbobot per kanal, parameter terkunci, jumlah percobaan dan seed bila memakai pengambilan sampel. Fit pada bagian awal saja, tahan bagian akhir untuk validasi. Jangan mengubah rating, kriteria, seri asli atau beban kontrak demi kelulusan. Parameter hasil fit menjadi revisi eksplisit dengan perbandingan sebelum/sesudah dan keputusan terpisah. Laporkan keterbatasan identifikasi, galat memburuk, ketidakpastian alat dan rentang sensitivitas parameter. Percobaan sampel bersifat kondisional. Data sintetis tidak mengesahkan akurasi jaringan nyata.

**Temuan.** Gunakan identitas persyaratan, fungsi aset, skenario dan jendela untuk menautkan temuan pada run tertentu. Tampilkan tingkat keparahan beralasan, bukti, penanggung jawab, tenggat, tindakan, status, log, catatan dan tautan ke model. Alur Terbuka → Ditangani → Menunggu uji ulang → Ditutup. Hanya uji ulang yang mencakup kewajiban sama pada kebutuhan setara, data mutakhir dan seluruh bukti yang dipersyaratkan dapat menutup temuan. Perubahan material membuka ulang atau menandai perlu tinjauan menurut dependensi. Dampak hilangnya aset tanpa pemetaan tetap terbuka. Perubahan tampilan dan impor duplikat tidak membatalkan hasil. Tahan penulisan keputusan lama meskipun tombol UI terlewati. Simpan riwayat asli, termasuk kegagalan awal. Catatan pemilik lokal bersifat deklaratif. Tidak ada tanda tangan atau persetujuan lapangan yang direka.

**Laporan keputusan.** Hasilkan satu snapshot yang sama untuk pembaca di aplikasi, laporan HTML mandiri yang dapat dicetak atau disimpan sebagai PDF, paket JSON portabel dan CSV bertabel. Sediakan 13 bagian yang dapat ditelusuri.

1. Ringkasan dan keputusan beserta alasan.
2. Basis desain, lingkup, versi syarat dan sumbernya.
3. Diagram satu garis per keadaan penting.
4. Register aset, rating dan impedansi.
5. Profil permintaan, pembangkitan, jadwal dan asumsi.
6. Aliran daya, rugi jaringan dan seluruh pelanggaran.
7. Kontingensi, cakupan, pemulihan dan ENS.
8. Kapasitas, target persis dan margin.
9. Alternatif setara, sensitivitas serta biaya bila tersedia.
10. Temuan, tindakan dan uji ulang.
11. Validasi, mutu observasi dan ketidakpastian.
12. Rekomendasi, penanggung jawab dan risiko tersisa.
13. Lampiran bukti, sumber, hash, build, skema dan petunjuk replay.

Gunakan judul serta unit berulang di tabel cetak, orientasi yang sesuai dan halaman tanpa potongan. Bagian kosong menjelaskan data yang belum tersedia. Pisahkan laporan historis dari status terbaru.

## 7. P4H · Beranda dan navigasi

Pertahankan identitas hijau, keseimbangan ruang dan HTML awal yang informatif. Diagram utama berasal dari model contoh yang sama dengan workspace. Pengunjung dapat memilih A/B/C/D, F1 atau T1, tunda 0/15/30 menit bila ada jalur cadangan, dan keadaan sebelum, awal gangguan, pemulihan serta sesudahnya. Tampilkan arah daya, jalur aktif/terputus, pelanggan, waktu dan alasan. Berikan tabel alternatif dan label teks. Kondisi mustahil tidak boleh tampak berhasil.

Tampilkan hasil B → C 68 → 33 MWh, 40 → 5 MWh kritis, 17.15 WIB serta **masih melanggar** pada F1 17.00–19.00. Sajikan contoh kedua 168 → 3 charger dengan asumsi dan batas yang jelas. Sediakan tombol “Uji tunda 15 menit”, “Uji ekspansi gabungan”, “Buka Validation Lab” dan “Lihat contoh laporan”. Hanya parameter contoh publik yang diizinkan untuk tautan. Buka tepat pilihan yang sama tanpa menimpa proyek aktif. Tampilkan status pada ponsel tanpa menggeser tabel. Hasil contoh ringan boleh dihitung saat build dengan pengujian kesetaraan terhadap mesin studi. Hindari pengunduhan simulator 3D saat tampilan pertama.

Perbarui metodologi dan indeks pencarian lokal studi/dokumentasi. Bedakan P2 tanpa transfer, P3 satu penerima, P4 beberapa kelompok, status dan batas bukti. Perbarui judul, deskripsi, OG/gambar pratinjau berbagi berkonten engineering, teks alternatif, canonical dan sitemap sesuai rute nyata. Jaga akses EV rumah 11,60 → 4,40 kW, empat tautan bermain, delapan studi, lab, tutorial, mikrogrid, kampanye, privasi serta empat event analitik lama. Hanya uji pengiriman event dengan tag simulasi lokal.

## 8. Mutu dan batas rilis

- Acuan numerik terpisah dari implementasi yang diuji. Pertahankan toleransi P3 dan empat snapshot OpenDSS lama. Tambah sepuluh snapshot pukul 17.00 pada B. Tanpa EV gunakan tambahan 0, 3,3, 3,4 MW induktif dan kontrol Q negatif eksplisit pada 3,4 serta 4 MW. Tanpa tambahan beban gunakan 168 dan 169 EV. Gabungkan 3,3 MW dengan 3, 4 serta 168 EV. Target selisih loading ≤0,0001 poin persentase, tegangan ≤0,00001 p.u., arus ≤0,06 A, daya ≤0,001 MW/MVAr dan rugi ≤0,0001 MW. Perluas referensi ke aliran balik dan tiap pulau. Selisih toleransi QA tidak menggeser ambang penerimaan produk.
- Uji energi analitis dan waktu deterministik dengan selisih ≤0,000001 MWh dan detik tepat. Periksa neraca sumber, layanan, rugi dan penyimpanan setiap tahap. Hitung ENS dengan referensi independen untuk semua 1.068 kasus. Untuk hasil sebagian gunakan subtotal dengan cakupan, tanpa ranking final.
- Uji progres, batal dan mulai ulang pada 7.031 kasus (79 × 89), 501 kandidat dan sapuan gabungan kecil yang dienumerasi penuh. Catat perangkat, durasi, ukuran, puncak memori dan latensi batal ≤2 detik. Batasi retensi detail besar lewat ringkasan per kasus, ekspor terpartisi berindeks dan rekonstruksi terverifikasi bila diperlukan. Jangan menghilangkan bukti mentah dari laporan portabel.
- Pertahankan data pengguna di perangkat. Gunakan data sintetis pada pengujian. Kendalikan impor besar, teks yang harus diperlakukan sebagai data, pemakaian kuota dan konflik tab. Pertahankan pembukaan proyek lama setelah pembaruan dan setelah pemulihan. Pisahkan versi penyimpanan agar rollback tidak merusak data.
- Lingkup adalah perencanaan kuasi-statis satu hari. Model tiga fasa tak seimbang, transien, hubung singkat, koordinasi proteksi, operasi jaringan fisik, GIS/SCADA, simulasi tahunan penuh dan optimasi ekonomi global tetap di luar rilis. Pelaporan perkiraan tahunan berbobot tidak menggantikan simulasi tahunan.
- Ikuti [panduan Goal](ARUNIKA_P4_GOAL.md) untuk pembuktian, penggabungan, publikasi, pemulihan dan syarat penutupan. Jangan menandai checkbox sebelum bukti ada.
