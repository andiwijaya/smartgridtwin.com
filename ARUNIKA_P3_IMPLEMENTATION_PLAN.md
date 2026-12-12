# Arunika · Rencana implementasi P2.1, P3A, P3B, P3C dan beranda

Disiapkan 12 Desember 2026 WIB untuk Goal berikutnya. Status **direncanakan**. Gunakan [checklist penerimaan](ARUNIKA_P3_CHECKLIST.md) sebagai daftar kerja dan [instruksi Goal](ARUNIKA_P3_GOAL.md) untuk eksekusi serta rilis. Ketiga dokumen ini cukup untuk memulai dari checkout bersih. Berkas lokal dalam `qa/` hanya bukti tambahan.

## 1. Hasil yang harus bisa dicapai engineer

Dari beranda, buka contoh Arunika, temukan penyebab overload, bandingkan A/B/C pada kebutuhan sama, lihat beban kritis yang bisa dipulihkan, cari jam kegagalan terburuk, lalu ukur batas tambahan beban, PV dan EV. Reviewer dapat membuka paket pada profil browser baru dan menelusuri setiap keputusan sampai interval, aset, asumsi, persyaratan dan bukti. Semua alur wajib hadir di produk, melalui masukan yang bisa diubah dan hasil yang bisa diekspor.

| Urutan | Keputusan pengguna | Keluaran wajib dan syarat lanjut |
| --- | --- | --- |
| 0 | Apa yang tetap benar dari P2? | Bukti versi lama, fixture, suite awal dan target pemulihan terdokumentasi |
| I · P2.1 | Apakah desain memenuhi syarat wajib? | Tiga hasil terpisah, aturan wajib berversi dan cakupan metrik. Lulus semua kasus I termasuk kontrol koreksi |
| A · P3A | Berapa beban kritis yang bisa dipulihkan? | Editor jalur cadangan, simulasi bertahap, validasi listrik, perbandingan A/B/C dan bukti |
| B · P3B | Kapan dampak terburuk terjadi? | Seluruh kombinasi aset × waktu mulai, cakupan jujur, detail interval dan pembanding run tunggal |
| C · P3C | Berapa kapasitas tambahan yang masih layak? | Tiga pencarian diskret, evaluasi alternatif desain, batas normal dan N-1 terpisah, bukti pembatas |
| H · Beranda | Bagaimana saya bisa mereproduksi temuan? | Beranda engineering, jalur contoh tanpa menimpa proyek, metodologi dan jalur belajar tetap lengkap |
| Q, R, S | Apakah versi publik benar? | Satu kandidat terpadu, artefak teruji yang sama di main dan Pages, smoke domain publik dan bukti pemulihan |

Kerjakan I sebelum memberi keputusan baru. A menyediakan evaluator per kejadian untuk B. C memakai evaluator I/A/B yang sama. Rancang beranda sejak awal, kunci angka dan tautannya sesudah studi dapat dibuka. Simpan checkpoint lokal per tahap. Rilis sebagai satu perubahan terpadu setelah seluruh uji kandidat lulus.

## 2. Titik awal dan kontrak bersama

Rujukan repo adalah [README](README.md), [P0/P1](ARUNIKA_WORKSPACE_CHECKLIST.md), [P2](ARUNIKA_P2_CHECKLIST.md) dan [rencana P2](ARUNIKA_P2_IMPLEMENTATION_PLAN.md). Catatan P2 merekam SHA aplikasi `46f7cb3eae46578f3e74b0d4f19be1957adf76a4`, commit dokumentasi `febb314`, Common Engine `0.3.0`, solver `radial-balanced/1.0.0`, evaluator `arunika-review/1.0.0`. Verifikasi lagi saat mulai. Jangan menganggap SHA dokumentasi sebagai SHA publik.

| Area repo | Perubahan yang diarahkan |
| --- | --- |
| [arunika.mjs](engineering/arunika.mjs), [project-model.mjs](engineering/project-model.mjs), [radial.mjs](engineering/radial.mjs) | Pertahankan referensi A/B. Pisahkan pembentukan topologi aktif, hitung per interval dan akuntansi energi agar run tunggal, batch serta pencarian identik |
| [review-rules.mjs](engineering/review-rules.mjs), [review-run.mjs](engineering/review-run.mjs), [review-observations.mjs](engineering/review-observations.mjs) | Evaluasi ulang aturan wajib dari sumber asli, periksa kelengkapan per metrik, cocokkan observasi pada versi dan kasus tepat |
| [review-archive.mjs](engineering/review-archive.mjs), [project-files.mjs](engineering/project-files.mjs), [project-storage.mjs](engineering/project-storage.mjs) | Versi skema, validasi sebelum tulis, arsip tidak berubah, replay, impor dan pemulihan kuota |
| [review-editor.mjs](engineering/review-editor.mjs), [review-page.mjs](engineering/review-page.mjs), [project-editor.mjs](engineering/project-editor.mjs), [workspace-page.mjs](engineering/workspace-page.mjs) | Editor, navigasi studi, keputusan per lapisan, diagram satu garis, tabel aksesibel, detail dan unduhan |
| [index.html](index.html), [home.css](home.css), [engineering/site.mjs](engineering/site.mjs), [tools/build-site.mjs](tools/build-site.mjs) | Beranda, halaman statis, metodologi, tautan, aset berversi dan worker yang benar-benar ada di dist |
| [tests](tests), [test](test), [package.json](package.json) | Tes unit, fixture independen, browser lokal dan publik, laporan mesin dan perintah baru di README |

### Fixture dan satuan yang dikunci

Gunakan `arunikaTemplate(14, 'existing')` dan `arunikaTemplate(14, 'upgraded')`. Sumber 1 p.u., basis 20 kV line-to-line dan 40 MVA, model radial seimbang P/Q konstan, profil sintetis mulai 11 Desember 2026 pukul 00.00 WIB, 96 interval 15 menit. Gunakan indeks [awal, akhir), jam WIB dan timestamp ber-offset di UI, UTC kanonik di penyimpanan. Beban Kota kritis PF 0,98, Pabrik 14 MW PF 0,95 aktif 09.00–21.00. Batas contoh 0,95–1,05 p.u., pembebanan ≤100%, ENS total dan kritis ≤0 MWh. Semua batas inklusif, nilai mentah menentukan status.

| Kontrol | Angka yang harus direproduksi |
| --- | --- |
| A, F1 26 MVA, R/X 0,11/0,19 Ω | F1 maksimum 139,8799544% pukul 17.00. Normal melanggar |
| B, F1 40 MVA, R/X 0,07/0,15 Ω | F1 maksimum 90,4812466% pukul 17.00. Normal memenuhi |
| Permintaan Pabrik 14 MW dibatasi 4 MW | 168 MWh diminta, 48 MWh dilayani, 120 MWh ENS. Permintaan aktual 4 MW adalah basis lain |
| A dan B, 17.00–19.00, indeks [68,76) | ENS total/kritis dalam MWh per kasus. F1 68/40, T1 68/40, F-KOTA 40/40, F-PABRIK 28/0 |
| A dan B, 00.00–02.00 | F1 32/32, T1 32/32, F-KOTA 32/32, F-PABRIK 0/0. Periksa status tiap aturan secara terpisah |

Untuk angka referensi di dokumen ini gunakan selisih absolut ≤0,001 poin persentase, ≤0,00001 p.u. dan ≤0,000001 MWh untuk ENS. Nilai tampilan dua desimal diuji sesudah pembulatan. Toleransi pembanding numerik tidak menambah kelonggaran persyaratan. Pertahankan toleransi dan tes independen OpenDSS yang ada. Semua data QA sintetis.

### Identitas, bukti dan pengalaman pengguna

- Bekukan permintaan dasar P/Q dan kelas kritis. Simpan hash terpisah untuk model, kebutuhan dasar, kriteria wajib, rencana studi, kebijakan pemulihan, kasus, durasi, profil tambahan dan observasi. Kunci input saat mulai. Jika berubah, hasil lama berlabel historis dan perlu run baru.
- Pasangkan kasus berdasarkan identitas aset, jenis, fungsi dan titik sambung yang sesuai, periode, basis waktu, kebutuhan dan aturan. Beda rating/impedansi atau jalur cadangan yang disengaja adalah variabel desain eksplisit. Percobaan A/B/C harus dapat dibandingkan pada empat kegagalan bersama. Tampilkan aset ekstra dan cakupan penuh tiap desain secara terpisah. Tahan perbandingan agregat bila cakupan wajib berbeda.
- Untuk setiap hasil tampilkan nilai, unit, margin, batas, waktu, aset, penyebab, cakupan dan bukti. Sediakan tabel yang dapat dipakai tanpa grafik, filter per kasus dan tombol ke interval pada diagram. Tampilkan status dengan teks. Dukung keyboard, fokus setelah perubahan, progres dan batal, keadaan kosong, kesalahan impor, perangkat sempit dan tanpa WebGL.
- Perbarui versi evaluator dan skema jika bentuk atau arti berubah. Simpan versi solver sesuai perubahan algoritme. Baca proyek P1, `smartgridtwin-project/2`, `smartgridtwin-arunika-review/1` dan studi publik lama. Verifikasi checksum versi asal sebelum migrasi salinan. Snapshot lama menunjukkan versi serta peringatan semantik lama, tanpa memberikan penerimaan proyek baru. Replay memakai ID baru, hubungan ke asal, input dan hash eksplisit.
- Paket JSON memuat semua input yang diperlukan untuk menghitung ulang, versi, daftar kandidat/kasus, ringkasan per kasus dan bukti rinci untuk kasus pembatas, terpilih, gagal dan kontrol. Kasus lain menyimpan ringkasan yang bisa dibuka tanpa solver dan cara mereproduksi detail. CSV memuat kolom status, alasan, cakupan, nilai mentah dan unit. Sel kosong dibedakan dari nol. Lindungi teks yang bisa dibaca sebagai formula.
- Validasi referensi, angka hingga, ukuran, integritas dan konsistensi ringkasan. Hitung ulang relasi dan status dari bukti yang bisa diverifikasi. Hash membuktikan konsistensi isi. Keaslian penanda tangan tidak diverifikasi. Arsip historis yang belum diverifikasi ulang tidak boleh menaikkan keputusan aktif. Simpan atomik di IndexedDB. Jika kuota habis pertahankan ekspor memori. Uji konflik tab, reload, pembatalan dan paket rusak.
- Studi dan file pengguna tetap lokal. Hindari data proyek di URL publik, referrer, log eksternal dan analitik. Gunakan ID contoh statis untuk CTA. Tanpa backend baru. Untuk batch/pencarian gunakan worker atau potongan kerja yang dapat dibatalkan. Kunci cache harus mencakup semua input yang memengaruhi hasil. Cegah respons run lama menimpa run baru.

## 3. I · P2.1 Integritas penerimaan

### Keputusan pada tiga lapisan

| Lapisan | Pertanyaan dan aturan |
| --- | --- |
| Perhitungan | Lengkap, parsial atau gagal. Cantumkan interval valid per metrik dan alasan seperti gagal konvergen atau bus terisolasi |
| Studi pilihan | Nilai hanya aturan rencana aktif. Tulis “Memenuhi kriteria terpilih” beserta jumlah. Tidak ada aturan yang relevan berarti UNKNOWN |
| Penerimaan proyek | Nilai seluruh baseline wajib secara independen. Tampilkan hasil per kasus, per keluarga normal/gangguan, dan keseluruhan beserta cakupan yang belum dijalankan |

Bentuk baseline wajib terpisah dari rencana pilihan. Untuk proyek baru Arunika buat dari sembilan aturan dasar P2, termasuk gangguan empat aset pada 17.00–19.00. Dukung pemilihan cakupan sweep B sebagai kewajiban eksplisit. Catat sumber, ID logis, versi, induk, alasan, nilai, satuan, aset/kelompok, bukti dan periode. Perubahan baseline selalu membuat versi baru yang terlihat dan membatalkan keterkaitan penerimaan lama. Edit rencana, hapus, abaikan atau pindahkan syarat tidak mengubah kewajiban. Untuk proyek lama tampilkan usulan berdasarkan basis tersimpan, tandai belum ditetapkan hingga disimpan. Jangan mengarang persyaratan dari rencana yang sudah dipersempit.

Bandingkan cakupan dan kekuatan aturan secara semantik. Tunjukkan syarat hilang, dilonggarkan, diganti aset, berubah sumber bukti, periode menyempit, pengecualian dan persyaratan belum ditinjau. Hitung kembali kewajiban dari hasil mentah untuk konteks yang sah. Pelanggaran yang terbukti selalu FAIL meski ada data kurang. Jika tidak ada pelanggaran dan ada kewajiban belum tercakup, belum ditinjau, tidak sah atau tanpa bukti, keputusan UNKNOWN. PASS hanya untuk set wajib tidak kosong yang seluruhnya ditinjau, dicakup dan lulus. Tampilkan alasan tertahan. Perubahan pada kedua sisi sekaligus tidak boleh menghilangkan perlindungan ini.

Nilai per jendela dari interval valid yang diharapkan. Pada 0/8 simpan total dan subtotal `null`. Pada 4/8 simpan subtotal terpisah disertai cakupan dan total `null`, tanpa ekstrapolasi. Pada 8/8 nol sah bila seluruh permintaan dilayani. Pelanggaran satu interval atau subtotal ENS yang sudah melebihi batas tetap FAIL. Isolasi yang berhasil dimodelkan memberi ENS sah untuk beban yang terputus. Tegangan bus terisolasi tetap tidak tersedia. Jangan isi tegangan atau loading dari daftar kosong dengan nol. Bedakan “input setara” dan “hasil bisa dibandingkan”. Blok selisih, peringkat dan rekomendasi dari data yang tidak sebanding atau tidak lengkap.

Kontrol positif terpisah diperlukan agar sistem dapat meluluskan bukti yang sah. Gunakan B dengan baseline uji tersendiri sejak awal berisi operasi normal dan F-PABRIK 00.00–02.00, tambahkan observasi wajib yang cocok. Uji kondisi gagal dan koreksi pada baseline uji yang sama. Nama dan ruang lingkupnya harus jelas. B tetap gagal pada keseluruhan baseline Arunika empat gangguan puncak.

## 4. A · P3A Pemulihan beban kritis

### Desain C dan skenario yang dapat diubah

Tambahkan desain C sebagai turunan B. Simpan definisi cadangan terpisah dari pohon P1. Pada contoh sintetis, sumber independen S2 sebesar 25 MVA, 1 p.u., tanpa beban awal, terhubung ke Kota lewat TIE normal terbuka 25 MVA, R/X 0,10/0,20 Ω pada basis yang sama. Profil Kota tetap. Jalur Pabrik tidak dipindahkan. Ini parameter uji usulan untuk Goal. Tambahkan pilihan ketergantungan ke T1 sebagai kontrol negatif, ketersediaan S2 per interval, beban awal sumber dalam P/Q, batas sumber dan penghubung, bus penerima, prioritas beban serta tunda pulih dalam kelipatan 15 menit. Sediakan salin, edit, validasi dan simpan sebagai revisi.

1. Untuk setiap interval bentuk jaringan aktif dari revisi dasar dan status kasus. Sebelum gangguan jalur cadangan terbuka. Dalam [awal, awal+tunda) hitung bagian terisolasi. Saat tunda selesai dan gangguan masih aktif, evaluasi pasokan pengganti bagi bagian terpilih. Saat akhir gangguan kembali ke kondisi dasar tanpa menghitung interval dua kali.
2. Pastikan satu sumber aktif per komponen bertegangan, satu induk per bus, tidak ada siklus, hubungan ke aset yang gagal, atau beban ganda. Pisahkan Kota dari jalur lama agar tidak memberi suplai balik ke Pabrik pada fixture C. Topologi tidak sah ditolak dengan alasan. Bagian tanpa sumber tercatat terisolasi. Jangan menonaktifkan validasi pohon P1 untuk mengakomodasi penghubung terbuka.
3. Hitung ulang setiap komponen bersumber dengan solver radial, lalu gabungkan layanan sesuai ID beban. Hitung daya sumber termasuk rugi dan beban awal, |S|, margin MVA, arus, loading seluruh cabang, tegangan ekstrem serta lokasi. Sumber cadangan di belakang T1 tidak tersedia saat T1 lepas. Gangguan yang tidak memutus Kota tidak memicu perpindahan Kota.
4. Gunakan pemulihan kelompok utuh secara deterministik. Jika kapasitas atau tegangan melanggar, catat percobaan ditolak beserta nilai pembatas dan gunakan keadaan valid tanpa transfer untuk interval itu. Jika solver gagal, tahan kesimpulan kelayakan dan bedakan kegagalan numerik dari ketidaktersediaan fisik. Tunda ≥ durasi berarti tidak ada pemulihan melalui cadangan. Tampilkan layanan yang kembali terputus bila sumber hilang di tengah jendela.
5. Tampilkan diagram sebelum, selama dan setelah gangguan, waktu pemulihan pertama dan berkelanjutan, MW pulih, menit tidak terlayani, ENS per beban, ENS kritis dan total, pengurangan absolut dan persen terhadap B. Selisih persen bila penyebut nol tidak tersedia. Cek keseimbangan energi setiap interval. Permintaan = terlayani + ENS. Impor bersih ditambah produksi terpakai = layanan + rugi, dalam satuan konsisten dan termasuk beban awal sumber bila dimodelkan.

### Acuan sintetis yang wajib dibuktikan

F1 terputus [68,76), jeda 1 interval. Kota 20 MW tidak dilayani 0,25 jam, lalu dilayani selama 1,75 jam. Pabrik 14 MW kehilangan 2 jam. Bila layak, ENS Kota 5 MWh, Pabrik 28 MWh, total 33 MWh, turun 35 MWh atau 51,47% dari B. ENS kritis berkurang 87,50%. Penerimaan tetap FAIL pada batas ENS nol. Tunda 0, 30 dan 120 menit memberi ENS total 28, 38 dan 68 MWh jika kondisi lainnya tetap. T1 dengan S2 independen memberi 33/5, sedangkan S2 bergantung T1 memberi 68/40. F-KOTA dengan suplai langsung Kota memberi 5/5, F-PABRIK 28/0.

Acuan cabang cadangan pada 20 MW, PF 0,98, tanpa beban awal dihitung dengan solver repo pada saat perencanaan. Tegangan Kota 0,99287804 p.u., arus 593,35881 A, loading 82,218208%, rugi aktif 0,1056224 MW. Cocokkan dengan penyelesaian dua bus independen atau OpenDSS termasuk P/Q sumber, toleransi arus 0,01 A dan daya 0,00001 MW/MVAr. Uji kapasitas 15 MVA, ketersediaan nol, jalur duplikat, siklus, tunda bukan kelipatan grid, beban awal tinggi dan tegangan jatuh secara terpisah. Ini studi kuasi-statis. Jangan menyimpulkan kemampuan transien, koordinasi proteksi atau kelayakan manuver di lapangan.

## 5. B · P3B Screening N-1 sepanjang profil

- Implementasikan pilihan satu jendela P2 dan sapuan seluruh waktu mulai. Durasi d bilangan bulat 1–96 interval. Waktu mulai s = 0 sampai 96−d inklusif. Kasus memakai [s,s+d). Tidak ada pengulangan tengah malam tanpa profil lanjutan. Tampilkan waktu di luar horizon yang tidak dicakup. Akhir 24.00 sah, interval sesudahnya tidak direka.
- Daftar aset normal aktif pada A/B/C terdiri dari T1, F1, F-KOTA, F-PABRIK. TIE normal terbuka dan S2 siaga dilaporkan dalam daftar perangkat cadangan dengan uji ketersediaannya sendiri. Jangan menghitung gangguan ganda sebagai N-1. Tambahan aset aktif lain harus ikut enumerasi menurut revisi masing-masing.
- Untuk d=8, ada 89 waktu mulai dari 00.00 sampai 22.00, 356 kasus per desain, 1.068 hasil untuk tiga desain. Normal dihitung terpisah. ID teknis memuat revisi dan kebijakan, kunci pasangan lintas desain memuat aset, jenis serta awal/akhir. Definisikan urutan deterministik. Tampilkan jumlah direncanakan, dikecualikan beserta alasan, dicoba, selesai penuh/parsial, gagal hitung, batal dan belum mulai. Tampilkan distribusi keputusan secara terpisah dari progres.
- Sediakan matriks aset × waktu dengan tabel alternatif, filter, daftar pelanggaran, jumlah jam mulai yang gagal, waktu terburuk per metrik, kondisi awal/pemulihan, beban kritis terputus, tegangan minimum dan loading tertinggi. Simpan semua seri waktu yang seri pada maksimum dan pilih waktu paling awal lalu ID sebagai wakil. Drill-down membuka persis revisi dan jendela, serta bisa dijalankan ulang secara tunggal.
- Periksa A/B untuk F1 dengan penjumlahan langsung profil. Puncak 68/40 MWh mulai 17.00 hingga 19.00 inklusif dengan sembilan waktu mulai seri. F-PABRIK 28 MWh pada puncak dan 0 pada 00.00. Untuk C, cek sampel ketika beban berubah di dalam jendela. Validasi seluruh kombinasi fixture kecil terhadap evaluator tunggal tanpa cache. Jangan jumlahkan ENS antarwaktu atau antarperistiwa sebagai kerugian tahunan.
- Pisahkan maksimum teramati dari kesimpulan lengkap. Kasus wajib hilang, pengecualian, gap dan pembatalan menghalangi PASS menyeluruh, tetapi pelanggaran terbukti tetap FAIL. Tidak boleh melekatkan satu dataset pengukuran ke seluruh jendela. Observasi wajib harus cocok dengan konteks yang tepat.
- Cache nilai per interval dan keadaan topologi hanya bila ekuivalen. Ringkas hasil dan simpan jejak pembatas agar memori tidak bertambah seperti jumlah kasus × seluruh baris satu hari. Tampilkan perkiraan pekerjaan sebelum mulai. Ukur 79 × 89 = 7.031 kasus per revisi pada profil 96 interval. Uji selesai penuh dan batal dengan progres terlihat. Target QA lokal untuk konfirmasi batal ≤2 detik pada mesin referensi yang dicatat, tanpa menyimpan run seolah lengkap.

## 6. C · P3C Hosting capacity dan pencarian desain

### Input serta akuntansi

Sediakan pemilih bus, revisi A/B/C atau kustom, jenis tambahan, profil 96 titik ternormalisasi, PF atau P/Q, rentang, langkah dan kriteria. Gunakan nilai dari editor atau CSV tervalidasi, asal dan zona waktu eksplisit. Simpan permintaan asli dan lapisan tambahan terpisah. Uji ketiga mode berikut secara mandiri dan bandingkan skenario pada input tambahan yang sama.

| Mode | Parameter dan batas yang harus dihitung |
| --- | --- |
| Beban | MW tambahan, PF, jam aktif, total energi tambahan, tegangan, loading trafo/feeder, ENS tambahan dan aset pembatas |
| PLTS | MW AC terpasang, profil produksi, Q/PF dengan konvensi tanda, produksi tersedia/terpakai, arah aliran di cabang dan sumber, batas ekspor sumber, tegangan naik, curtailment MW/MWh dan batasnya |
| EV | Jumlah charger bulat, pilihan 7/22/50 kW, PF, jendela tersambung, kebutuhan kWh per kendaraan, simultanitas/profil dan daya maksimum. Bandingkan langsung dan terjadwal pada kebutuhan energi serta tenggat sama |

Kebutuhan P1 tetap nonnegatif. Pisahkan injeksi PV dari permintaan. Di bus bersumber, P neto = beban terlayani dikurangi PV terpakai, Q juga bertanda. Izinkan aliran balik pada solver, periksa rating berdasarkan magnitudo arus. PV tanpa kemampuan membentuk jaringan tidak menyuplai bagian terisolasi. Pisahkan curtailment dari ENS. Tampilkan sumber daya yang diizinkan diekspor. Mode tanpa pembatasan produksi harus melaporkan kegagalan bila ekspor melebihi batas. Mode dengan pembatasan harus menghitung ulang aliran dan membatasi energi yang boleh dipangkas agar kapasitas tidak tampak tak terbatas.

EV langsung mulai saat tersedia sampai kebutuhan tercapai. Jadwal terkelola menggunakan strategi deterministik yang dijelaskan, misalnya alokasi energi pada interval dengan sisa kapasitas terbesar lalu hitung ulang. Penuhi batas per charger dan waktu keberangkatan. Energi tersisa saat tenggat adalah defisit layanan. Jangan menghitung energi yang hanya dipindahkan jamnya sebagai defisit atau menghitung defisit dua kali. Laporkan keterbatasan strategi dan tampilkan jadwal per interval. Gunakan contoh fleksibel terpisah dengan kebutuhan lebih kecil dari energi maksimum jendela.

### Pencarian yang dapat diverifikasi

1. Uji kondisi tanpa tambahan. Tampilkan pelanggaran awal seperti overload A atau ENS B pada N-1. Jika x=0 sudah gagal, tandai kondisi dasar tidak layak. Lanjutkan untuk menemukan kawasan layak terpisah, misalnya injeksi PV yang memperbaiki kondisi tertentu.
2. Bangkitkan kisi kandidat dari minimum, maksimum dan langkah dengan bilangan bulat berskala. Tampilkan rentang efektif dan jumlah kandidat. Tolak input tidak hingga, langkah nol/negatif, profil tidak lengkap atau jumlah yang melampaui batas terdokumentasi. Jangan potong cakupan secara diam-diam.
3. Evaluasi seluruh kisi untuk mode normal 96 interval dan pilihan normal + N-1 satu jendela atau seluruh sapuan B. Gunakan evaluator A untuk desain cadangan. Berikan status teknis yang dicari dan status penerimaan proyek secara terpisah. Hasil simulasi tidak boleh menghapus kewajiban pengukuran proyek.
4. Jangan asumsikan fungsi selalu monoton. Simpan semua rentang lulus, kandidat tertinggi lulus, kandidat berikut yang melanggar, aset/jam/kasus pembatas, nilai aktual, margin, rugi serta batas aktif. Jika semua lulus, laporkan setidaknya sebesar batas atas yang diuji. Bedakan tidak ada kandidat layak, hanya nol layak, dan hasil belum lengkap. Bila kasus kurang, laporkan temuan sementara tanpa menyatakan kapasitas maksimum terverifikasi.
5. Untuk target tambahan yang sama, evaluasi daftar kandidat desain F1 dan T1 dengan rating dan impedansi eksplisit, termasuk pilihan jalur cadangan. Tampilkan desain yang memenuhi, alasan penolakan dan kapasitas minimum di antara opsi yang diuji untuk aset yang dipilih saat parameter lain tetap. Tunjukkan perpindahan aset pembatas dan tambahan kapasitas per desain. Pengguna dapat menyimpan kandidat sebagai revisi baru dan menjalankan ulang studi. Tidak mengklaim optimum biaya.

### Acuan numerik untuk tes C

Perhitungan awal memakai `solveRadial` repo terhadap B normal, di bus Pabrik, tanpa tambahan lain, tanpa batas ekspor untuk kontrol PV, dengan batas listrik standar dan tanpa curtailment. Ketiga baris independen. Angka ini membantu regresi, belum membuktikan fitur P3C. Tambahkan perhitungan pembanding independen untuk aliran balik dan uji kisi brute force terpisah dari algoritme produksi.

| Profil uji sintetis | Terakhir lulus | Pertama gagal | Pembatas dan waktu awal |
| --- | --- | --- | --- |
| Beban 0–6 MW langkah 0,1 MW, 09.00–21.00, PF 0,95 | 3,3 MW pada 99,77544% | 3,4 MW pada 100,05844% | T1, 17.00 |
| PV 0–40 MW AC langkah 1 MW, 10.00–14.00 produksi penuh, selainnya nol, Q=0 | 33 MW pada 98,55180% | 34 MW pada 103,39735% | F-PABRIK, 10.00 |
| EV 0–180 unit langkah 1, 22 kW PF 1, 17.00–21.00, 88 kWh/unit, serentak penuh | 168 pada 99,95740% | 169 pada 100,01413% | T1, 17.00 |

Uji juga kenaikan tegangan, ekspor sumber, pembatasan PV, jaringan terisolasi serta kandidat gagal di tengah rentang dengan fixture khusus. Pada B dengan syarat ENS nol dan F1 lepas 17.00–19.00, seluruh kisi tambahan beban di atas gagal termasuk nol. Untuk kontrol positif N-1 gunakan fixture terpisah yang layanan wajibnya tetap terpenuhi, serta bandingkan setiap kandidat kecil dengan sapuan lengkap. Tampilkan kasus, asumsi dan langkah pada setiap angka kapasitas.

## 7. H · Beranda dan jalur belajar

**Judul usulan** — Rancang dan uji jaringan distribusi listrik.

**Pengantar** — Periksa aliran daya, temukan batas kapasitas, dan bandingkan pemulihan beban kritis saat satu aset terputus.

1. Gunakan satu H1. CTA utama “Buka Engineering Workspace” menuju `/workspace/`. CTA kedua “Bandingkan desain Arunika” membuka contoh A/B/C dengan satu tindakan dari beranda, tanpa login atau penimpaan proyek. Gunakan rute yang dapat dimuat ulang dengan ID contoh publik stabil, misalnya `/workspace/arunika/#contoh-arunika`. Pisahkan dari ID proyek pribadi. Membuka contoh berulang tidak membuat duplikat. Sediakan simpan salinan eksplisit.
2. Tampilkan diagram satu garis yang terbaca sebagai pusat studi. Tandai Sumber, T1, F1, Kota, Pabrik, kelas kritis dan jalur cadangan C. Bedakan normal, gangguan dan kondisi setelah pemulihan lewat teks serta simbol. Kontrol A/B/C dan jam membuka tampilan yang benar, tersedia tabel pengganti dan narasi singkat untuk pembaca layar.
3. Jelaskan temuan “Mengapa F1 yang sudah diperkuat masih kehilangan 40 MWh beban kritis?” Tampilkan 139,88% → 90,48% sebagai puncak normal A/B, serta 68 MWh total termasuk 40 MWh kritis untuk F1 lepas 17.00–19.00 WIB pada B. Angka C hanya muncul setelah simulasi valid dengan asumsi dan status ENS nol. Hitung ringkasan saat build dari fixture yang sama, uji konsistensi dengan workspace. Jangan menulis klaim hasil lapangan.
4. Tata navigasi berbahasa Indonesia untuk Workspace, Studi jaringan, Validasi, Studi kasus, Lab energi, Belajar dan Metodologi. Gunakan halaman atau bagian yang benar-benar ada. Kelompokkan di layar sempit. Berikan pintasan ke pemulihan, sapuan N-1, kapasitas dan bukti. Pertahankan EV, empat tautan bermain beranalitik, misi, tutorial, microgrid, panduan, privasi, seluruh URL lama dan delapan studi. Perbarui title, deskripsi, Open Graph, canonical, sitemap dan tautan lintas halaman sesuai perubahan rute.
5. Pertahankan HTML bermakna tanpa JS, tautan biasa, kontras, fokus dan reduced motion. Hindari memuat simulator 3D, solver berat atau worker di awal beranda. Bandingkan ukuran transfer dan waktu muat dengan baseline. Uji 360, 390, 768, 1360 px dan tinjau screenshot. Hindari overflow halaman. Tabel lebar mempunyai area gulir tersendiri berlabel.
6. Perbarui tes lama yang mengasumsikan satu `figcaption` EV. Targetkan bagian EV secara spesifik dan tetap periksa 11,60 serta 4,40, lalu tambah pemeriksaan hero Arunika dan kedua CTA. Verifikasi event lama tepat satu kali, event baru bila ada hanya daftar statis aman. Jangan mengirim data studi, parameter URL atau pengenal lokal ke analitik.

## 8. Q · Bukti dan kelayakan kandidat

- Tambahkan tes Node untuk setiap modul dan suite browser baru `npm run test:arunika-p3` serta `npm run test:home`. Keduanya adalah pekerjaan implementasi. Dukung origin preview/produksi, direktori bukti dan mode smoke. Dokumentasikan perintah, versi, jenis fixture dan arti setiap status. Perbarui metodologi untuk asumsi sumber, batas kuasi-statis, akuntansi daya, cara menghitung maksimum diskret dan batas validasi.
- Jalankan matriks [checklist](ARUNIKA_P3_CHECKLIST.md) di unit, browser dan bukti hasil. Gunakan mode jaringan untuk smoke publik dan jangan mengarahkan permintaan domain ke dist. Baca paket yang benar-benar diunduh, muat di profil baru, bandingkan nilai dan alasan. Untuk kasus ekstrem gunakan fixture sintetis lewat fasilitas pengguna yang tervalidasi. Jangan meluncurkan jalan pintas pengujian tersembunyi ke produksi.
- Simpan bukti terpisah per percobaan menurut [runbook Goal](ARUNIKA_P3_GOAL.md). Setiap ID mempunyai hasil aktual, lingkungan, SHA dan rujukan berkas. Untuk kegagalan simpan diagnosis, perbaikan dan hasil ulang. Rilis hanya jika setiap gate kandidat lulus. Perubahan aplikasi setelah pengujian memerlukan kandidat yang dibangun dan diuji ulang.
- Hasil akhir harus menyebut cakupan fisik, data sintetis, batas metode dan kasus yang masih melanggar. Smoke lulus berarti aplikasi memberi keputusan yang benar termasuk FAIL dan UNKNOWN yang memang diharapkan. Jangan melonggarkan syarat demi label hijau.

## 9. R dan S · Rilis, pemulihan dan penutupan

Jalankan langkah Git, verifikasi artefak, Cloudflare Pages dan pemulihan dari [instruksi Goal](ARUNIKA_P3_GOAL.md). Laksanakan semua butir S pada [checklist](ARUNIKA_P3_CHECKLIST.md) di domain publik untuk SHA aplikasi yang sama. Catat rilis bukti terpisah bila penutupan checklist menghasilkan commit dokumentasi sesudah SHA aplikasi.

Batas pekerjaan ini mencakup P2.1, P3A/B/C dan beranda. Kalibrasi parameter lapangan, workflow persetujuan organisasi, analisis biaya, reliabilitas tahunan probabilistik, model tiga fase tak seimbang dan studi proteksi tetap di luar rilis ini. Pertahankan pemeriksaan pengukuran yang sudah tersedia dan status validasi numerik sesuai bukti yang benar-benar dijalankan.
