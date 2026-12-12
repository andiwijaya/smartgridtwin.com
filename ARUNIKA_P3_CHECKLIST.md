# Arunika · Checklist P2.1, P3A, P3B, P3C dan beranda

Status akhir **90/90 terverifikasi** pada 2026-12-12 08:52:23 WIB. Gunakan [rencana](ARUNIKA_P3_IMPLEMENTATION_PLAN.md) dan [runbook](ARUNIKA_P3_GOAL.md) untuk mereproduksi pemeriksaan.

**Rilis produksi** · [SmartGridTwin](https://smartgridtwin.com/) · [Perencanaan Arunika](https://smartgridtwin.com/workspace/perencanaan/) · [Manifest](https://smartgridtwin.com/release.json) · Commit aplikasi `4faaefff81e1139a82e00999b0c497d1e89f1694` · Cloudflare Pages `826c63aa-0c71-4f65-acb4-130713ed85a4`. Common Engine 0.3.0 · radial-balanced/1.0.0 · arunika-review/2.0.0.

**Bukti** · 53 tes unit, 7 suite kandidat dan 6 suite produksi lulus. 15 berkas publik cocok byte demi byte dengan artefak. Deployment sehat sebelumnya `4126a105-716f-4e78-9c30-d9233ad3badb` tetap menjadi target pemulihan. Rollback tidak diperlukan.

**Hasil engineering** · F1 139,88% → 90,48% pada A/B. Saat F1 lepas pukul 17.00–19.00 WIB, ENS total/kritis pada B sebesar 68/40 MWh dan pada C sebesar 33/5 MWh. Keduanya tetap melanggar batas ENS nol. Screening B dan C masing-masing 356 kasus. Kisi normal B untuk percobaan terpisah memberi 3,3 MW beban tambahan, 33 MW AC PLTS dan 168 charger 22 kW. Data sintetis dan kelayakan diskret dalam cakupan yang diuji.

**Catatan uji** · Tes ponsel awal menunggu gambar kampanye yang dimuat saat digulir. Harness kini menggulir ke gambar sebelum memeriksa decoding. Suite rilis diulang pada artefak yang sama dan domain produksi. Commit penutupan hanya memuat perubahan tes dan dokumentasi.

**Lokasi bukti lokal** · `qa/arunika-p3/run01/evidence-index.json` memetakan semua ID ke bukti dan checksum. Ringkasan ada di `qa/arunika-p3/run01/production/4faaefff81e1139a82e00999b0c497d1e89f1694/release-summary.json`. Direktori qa tidak dilacak Git. Kelompok bukti berikut adalah kategori logis. Bukti tahap I sampai H memakai artefak kandidat final di candidate/<SHA>/, terpisah dari production/<SHA>/.

| Fase | Butir | Kelompok bukti |
| --- | ---: | --- |
| 0 · Baseline dan jalur pemulihan | 7 | `baseline/` |
| I · P2.1 · Integritas penerimaan | 17 | `integrity/` |
| A · P3A · Alternatif dan pemulihan | 12 | `restoration/` |
| B · P3B · Screening seluruh waktu mulai | 10 | `sweep/` |
| C · P3C · Kapasitas dan pilihan desain | 12 | `capacity/` |
| H · Beranda, konten dan aksesibilitas | 8 | `home/` |
| Q · Bukti lintas versi dan kandidat | 10 | `candidate/` |
| R · Git dan publikasi | 4 | `release/` |
| S · Smoke produksi dan penutupan | 10 | `production/` |

## 0 · Baseline dan jalur pemulihan

- [x] **0.01** Catat aturan repo terbaru, status Git, branch, HEAD, origin/main setelah fetch, perbedaan aplikasi dan dokumen, perubahan lokal yang harus dilindungi dan jalur integrasi.
- [x] **0.02** Ambil manifest HTTPS publik, versi Common Engine, solver, evaluator dan skema, deployment sehat Pages, kecocokan commit dan cara pemulihan. Verifikasi akses Git, build, registry dan Cloudflare tanpa mencetak rahasia.
- [x] **0.03** Simpan ekspor sintetis asli studi lama, proyek P1, proyek P2, arsip P2 lengkap, parsial dan pengukuran, beserta checksum. Bila qa lama tidak ada, buat ulang dari baseline yang tepat sebelum perubahan.
- [x] **0.04** Jalankan suite awal yang tersedia. Catat log, jumlah tes, kegagalan lama dan lingkungan Node, browser serta Playwright. Ambil screenshot beranda dan alur editor awal.
- [x] **0.05** Reproduksi A/B, cap 14→4 MW dan basis 4 MW, serta delapan pasangan aset/jam dari tabel kontrol rencana. Simpan JSON dan CSV. Jelaskan setiap perbedaan.
- [x] **0.06** Reproduksi kelemahan audit dengan model sama di kedua sisi. Hapus aturan loading, hilangkan ENS, dan gunakan R F1 100 Ω secara terpisah. Catat keputusan, angka mentah serta cakupan, tanpa menganggap hasil lama sebagai target baru.
- [x] **0.07** Buat indeks bukti per ID, definisikan cara melanjutkan setelah interupsi dan simpan target pemulihan terpisah dari kandidat.

## I · P2.1 · Integritas penerimaan

- [x] **I.01** Buat baseline Arunika berversi dari sembilan aturan dan empat kasus puncak. Cek ID, sumber, induk, alasan perubahan, status tinjauan, hash dan histori.
- [x] **I.02** Ubah versi baseline secara eksplisit. Pastikan versi lama utuh, hasil lama kedaluwarsa terhadap baseline baru dan rencana uji tidak dapat menimpa baseline.
- [x] **I.03** Tampilkan perhitungan, studi pilihan dan penerimaan proyek terpisah per kasus, keluarga dan keseluruhan. B normal memenuhi, tetapi empat kasus puncak melanggar.
- [x] **I.04** A, hapus normal-loading pada kedua rencana identik. Studi pilihan dapat lulus, proyek FAIL terhadap 139,88% dan batas 100%.
- [x] **I.05** A, longgarkan hanya batas studi ke 150%. Baseline 100% tetap FAIL. Uji nilai mentah tepat pada batas dan sedikit di atas batas.
- [x] **I.06** A, pindahkan pemeriksaan wajib F1 ke F-KOTA. F1 tetap dievaluasi dan pelanggaran tidak hilang meski ID aturan tetap.
- [x] **I.07** A, persempit jendela studi ke jam ringan. Evaluasi kewajiban sehari penuh dari data tersedia dan temukan puncak 17.00. Jika data puncak tidak ada hasilnya tertahan.
- [x] **I.08** Hapus hanya pemeriksaan ENS total, gunakan F-PABRIK 28/0. Proyek FAIL. Uji terpisah hanya ENS kritis dengan baseline kontrol yang mengizinkan ENS total dan melarang ENS kritis.
- [x] **I.09** Hapus kedua aturan ENS dari rencana. F1 68/40 tetap FAIL pada proyek walau studi terpilih memenuhi. Perlihatkan aturan yang dihilangkan.
- [x] **I.10** Kecualikan satu kasus wajib dengan alasan pada kontrol lain yang memenuhi. Jika tanpa data kasus itu hasil UNKNOWN. Jika ada pelanggaran sah pada kasus tersisa hasil FAIL. Uji juga screening dimatikan.
- [x] **I.11** Uji secara terpisah syarat belum ditinjau, diabaikan, hilang dan set wajib kosong. Tidak ada PASS. Jangan samakan proyek lama tanpa baseline dengan proyek diterima.
- [x] **I.12** Wajibkan observasi. Uji dataset hilang, sebagian, salah aset, salah kasus, beda hash dan perubahan Keduanya ke Simulasi. Kekurangan data menghasilkan UNKNOWN, pelanggaran terukur tetap FAIL.
- [x] **I.13** Paksa 0/96 valid dan F-KOTA 0/8 saat R F1 100 Ω. Cek null, tanda pisah, alasan, dan tidak ada delta atau peringkat. Bedakan kesetaraan input dari kelayakan perbandingan.
- [x] **I.14** Uji 4/8 dengan subtotal sah tanpa pelanggaran dan dengan pelanggaran. Total null pada keduanya, label parsial, UNKNOWN lalu FAIL. Uji juga 8/8 dengan ENS nol sah.
- [x] **I.15** Bedakan bus terisolasi dari kegagalan solver. Tegangan bus terisolasi kosong, energi terputus terhitung, loading tanpa cabang terukur kosong. Pisahkan cakupan per metrik dan per jendela.
- [x] **I.16** Uji beda basis 14 vs 4 MW, definisi kritis, rencana, sumber observasi, durasi, kasus dan aset berganti fungsi. Tolak selisih yang tidak sah. Urutan input kanonik tidak mengubah hash.
- [x] **I.17** Untuk setiap uji negatif periksa UI, JSON, CSV, arsip dibuka ulang dan replay. Jalankan kontrol koreksi dengan persyaratan asli dipulihkan, desain diperbaiki dan observasi lengkap. B pada baseline kontrol normal + F-PABRIK malam harus PASS tanpa mengubah baseline default.

## A · P3A · Alternatif dan pemulihan

- [x] **A.01** Sediakan A, B dan C dari satu basis P/Q. Salin, edit dan simpan C tanpa mengubah A/B. Periksa parameter S2, TIE, dependensi, ketersediaan, prioritas dan tunda di UI serta paket.
- [x] **A.02** Jalankan normal C. TIE tidak aktif, S2 tanpa beban awal, hasil beban dan rugi jaringan sama dengan B. P1 tetap memvalidasi pohon sumber tunggal.
- [x] **A.03** C, F1 lepas 17.00–19.00. Periksa indeks 67, 68, 69, 75, 76, status topologi, layanan Kota dan Pabrik serta diagram. Tepat delapan interval gangguan.
- [x] **A.04** Buktikan kondisi C layak secara listrik melalui referensi dua bus independen sesuai toleransi rencana. Periksa tegangan, arus, loading, rugi, P/Q sumber dan sisa MVA.
- [x] **A.05** C, tunda 15 menit. Verifikasi 5 MWh Kota, 28 MWh Pabrik, total 33 MWh, pengurangan 35 MWh dan 87,50% kritis. Status proyek tetap FAIL.
- [x] **A.06** C, tunda 0, 30, 120 dan lebih dari 120 menit. ENS total 28, 38, 68 dan 68 MWh. Tolak tunda negatif atau tidak selaras 15 menit.
- [x] **A.07** T1 lepas. S2 independen memberi 33/5. Ubah hanya dependensi S2 ke T1 dan buktikan 68/40. Peta dependensi dan alasan terlihat.
- [x] **A.08** Uji F-KOTA 5/5 dan F-PABRIK 28/0. Kota tetap dilayani lewat rute biasa pada gangguan Pabrik. Pabrik tidak menerima layanan ganda atau suplai balik terselubung.
- [x] **A.09** Uji secara terpisah sumber 15 MVA, TIE 15 MVA, beban awal tinggi dan penurunan tegangan. Setiap penolakan menyebut pembatas dan tidak mengkreditkan pemulihan yang gagal.
- [x] **A.10** Uji sumber tidak tersedia sepanjang kejadian dan hilang setelah sempat pulih. Cek waktu pulih pertama, layanan berkelanjutan, durasi padam serta ENS aktual.
- [x] **A.11** Tolak simpul tak dikenal, penghubung duplikat, siklus, dua sumber dalam satu komponen dan lintasan melalui aset gagal. Nonkonvergensi tidak dianggap pemulihan sukses.
- [x] **A.12** Periksa neraca tiap interval per beban dan sumber, ekspor per tahap, nilai persen terhadap pembagi nol, jam melewati perubahan profil, drill-down A/B/C serta replay identik.

## B · P3B · Screening seluruh waktu mulai

- [x] **B.01** Pisahkan mode satu jendela P2, seluruh waktu mulai, dan run normal. Preview durasi, zona waktu, daftar aset aktif, jalur siaga dan alasan pengecualian.
- [x] **B.02** Uji d=1, 8, 96 menghasilkan 96, 89, 1 waktu mulai per aset. Tolak d=0, pecahan dan >96. Kasus terakhir d=8 ialah 22.00–24.00. Tidak ada wrap ke hari berikut.
- [x] **B.03** Uji seluruh A/B/C untuk d=8. Catat 356 kasus unik per desain, 1.068 total, tanpa normal dan perangkat siaga. Progres dan jumlah status konsisten.
- [x] **B.04** Cocokkan seluruh 356 hasil per desain fixture Arunika dengan eksekusi tunggal tanpa cache. Periksa ENS, kritis, tegangan, loading, status, pemulihan dan identitas interval.
- [x] **B.05** Hitung langsung dari profil A/B. F1 maksimum 68/40 pada sembilan waktu mulai 17.00–19.00, wakil 17.00. F-PABRIK 00.00 nol, 17.00 sebesar 28 MWh.
- [x] **B.06** Cocokkan C ketika gangguan melintasi perubahan beban dan akhir horizon. Uji urutan stabil, waktu seri, klik sel tabel/diagram membuka revisi dan kasus tepat.
- [x] **B.07** Tambah satu aset aktif, ubah tipe atau titik sambung dengan ID sama, lalu uji pengecualian. Hanya pasangan setara dapat dibandingkan. Daftar lengkap tiap sisi tetap terlihat.
- [x] **B.08** Uji gap pengukuran, solver gagal dan satu kasus belum dijalankan. Maksimum parsial berlabel sementara, tidak ada klaim cakupan penuh atau penjumlahan ENS tahunan.
- [x] **B.09** Batalkan di tengah proses. Simpan dan buka paket parsial, lalu mulai run baru dengan parameter berbeda. Hitungan lama tidak dapat mengganti hasil baru. Rekam waktu respons.
- [x] **B.10** Stress 79 cabang × 89 waktu mulai pada 96 interval. Catat 7.031 kasus, waktu, memori, ukuran bukti serta respons pembatalan sesuai rencana. Ulangi kontrol kecil setelah stress.

## C · P3C · Kapasitas dan pilihan desain

- [x] **C.01** Editor menerima pilihan revisi/bus, mode, profil, PF, satuan, jam, rentang, langkah dan kriteria. Uji CSV, timestamp, duplikat, NaN, horizon, langkah salah dan batas ukuran. Input gagal tidak menimpa data.
- [x] **C.02** Pastikan permintaan asli P1 tetap. Simpan lapisan tambahan, hash parameter dan asal profil. Uji ulang setelah mengubah satu parameter untuk membuktikan hasil lama tidak terpakai.
- [x] **C.03** B normal, beban di Pabrik. Periksa 61 kandidat dari 0 hingga 6 MW. Batas 3,3 MW, 3,4 gagal pada T1 17.00. Cocokkan angka mentah dengan tabel C.
- [x] **C.04** B normal, PLTS di Pabrik. Periksa 41 kandidat 0–40 MW AC. Batas 33 MW, 34 gagal pada F-PABRIK 10.00. Pisahkan arah aliran cabang dan ekspor sumber.
- [x] **C.05** Gunakan referensi independen aliran balik. Uji tegangan tinggi, batas ekspor aktif, Q bertanda, PV malam nol dan PV tanpa pembentuk jaringan saat bus terisolasi.
- [x] **C.06** Uji curtailment dinonaktifkan, diaktifkan dengan batas energi, dan batas terlampaui. Pastikan produksi tersedia = terpakai + dipangkas, neraca dan ENS terpisah.
- [x] **C.07** B normal, 181 kandidat EV 0–180 charger 22 kW serentak. Batas 168, 169 gagal pada T1 17.00. Cek energi per kendaraan dan jumlah bulat.
- [x] **C.08** Uji pilihan 7 dan 50 kW serta profil fleksibel 22 kW. Bandingkan langsung vs terkelola dengan kebutuhan sama. Verifikasi jadwal, simultanitas, batas daya, tenggat dan kekurangan energi.
- [x] **C.09** Uji kisi tidak monoton dengan lebih dari satu rentang lulus, seluruh kisi lulus, hanya nol lulus, tidak ada kandidat layak, dan titik tidak diketahui. Periksa label batas atas dan larangan klaim maksimum tanpa cakupan.
- [x] **C.10** Uji mode normal vs N-1 satu jendela dan seluruh waktu. B gagal termasuk x=0 pada syarat ENS nol saat F1 terputus. Tambahkan fixture positif dan cocokkan semua kandidat kisi kecil dengan enumerasi penuh.
- [x] **C.11** Uji pemeringkatan opsi F1/T1 dan cadangan pada target sama. Perlihatkan rating/impedansi, aset pembatas berpindah, kandidat ditolak, kapasitas minimum di antara opsi layak. Simpan sebagai revisi dan hitung ulang.
- [x] **C.12** Batalkan pencarian dan jalankan ulang. Periksa cache, progres, ekspor semua kandidat dan alasan, kasus pembatas, paket parsial, replay dan kelayakan pengukuran proyek yang tetap independen.

## H · Beranda, konten dan aksesibilitas

- [x] **H.01** Sajikan satu judul engineering, pengantar, tombol workspace dan studi A/B/C di awal halaman. Pastikan konten utama dan navigasi tetap tersedia tanpa JavaScript.
- [x] **H.02** Cocokkan 139,88%, 90,48%, 68 MWh dan 40 MWh dengan perhitungan fixture yang dibangun. Sertakan satuan, jam, kondisi, label sintetis dan tautan ke metode. Angka C harus cocok dengan simulasi valid.
- [x] **H.03** Uji diagram satu garis A/B/C dan kondisi gangguan serta narasi dan tabel alternatif. Periksa jalur studi langsung, tautan dibuka ulang, kembali, simpan salinan, tanpa menggandakan atau menimpa proyek aktif.
- [x] **H.04** Periksa akses ke studi jaringan, pemulihan, N-1, kapasitas, validasi, contoh, lab, belajar, metodologi, privasi dan panduan. Cek status HTTP, tujuan aktual, canonical, OG dan sitemap.
- [x] **H.05** Pertahankan EV dan bukti angka 11,60 serta 4,40 di bagian EV, delapan studi lama, empat tautan bermain, tutorial, kampanye, microgrid dan tautan lama.
- [x] **H.06** Periksa keyboard, fokus terlihat, kontras, teks status, reduced motion, pembesaran, mode tanpa WebGL dan screenshot 360/390/768/1360 px. Tidak ada tombol terpotong atau overflow halaman.
- [x] **H.07** Bandingkan ukuran transfer/waktu muat awal dengan baseline. Periksa empat event analitik lama tepat sekali pada harness simulasi dan tidak ada data proyek, parameter pribadi atau isi file keluar.
- [x] **H.08** Publikasikan metodologi dan asumsi A/B/C, batas N-1, pencarian diskret, contoh pengukuran, arti status dan batas model. Pastikan setiap klaim kuantitatif punya studi yang bisa direproduksi.

## Q · Bukti lintas versi dan kandidat

- [x] **Q.01** Versikan skema dan evaluator. Uji pembukaan fixture asli studi lama, P1, proyek P2 dan review P2 di browser bersih serta upgrade IndexedDB pada profil yang sudah berisi data. Pertahankan file asal dan hash.
- [x] **Q.02** Ekspor paket baru I/A/B/C dan CSV, lalu buka di profil bersih tanpa replay. Bandingkan tabel, keputusan, metrik, alasan dan cakupan. Replay membuat ID baru dan tetap menautkan versi lama.
- [x] **Q.03** Tolak struktur tak dikenal, hash rusak, referensi putus, nilai tidak hingga, payload terlalu besar dan status bertentangan walau checksum dihitung ulang. Periksa formula CSV dan teks impor berbahaya sebagai teks biasa.
- [x] **Q.04** Cek reload, konflik dua tab, simpan atomik, kehabisan kuota, gagal unduh, impor batal dan ekspor pemulihan. Data yang gagal disimpan tidak diberi label tersimpan.
- [x] **Q.05** Pantau permintaan saat edit, impor, run, navigasi, buka ulang dan unduh. Gunakan penanda sintetis pada nama proyek, aset, observasi, profil tambahan dan catatan. Tidak ada kebocoran lewat URL, header referer, body atau telemetry.
- [x] **Q.06** Tambahkan tes unit, suite browser P3 dan beranda, petunjuk README dan runner smoke jaringan. Laporkan exit code, jumlah tes, kasus yang dijalankan, kesalahan console dan kegagalan resource.
- [x] **Q.07** Jalankan npm test, empat snapshot OpenDSS, pembanding dua bus, referensi transfer serta aliran balik, dan pemeriksaan konservasi energi. Tidak ada tes wajib dilewati.
- [x] **Q.08** Buat kandidat commit bersih. Build dengan SMARTGRID_RELEASE_SHA penuh. Verifikasi release.json, engine, worker, sitemap, aset dan manifest SHA-256 setiap file dist. Pastikan qa, rahasia dan data pengguna tidak ikut dist.
- [x] **Q.09** Jalankan seluruh suite di runbook pada artefak itu termasuk preview HTTP, kontrol analitik lokal, kampanye dan checkpoint microgrid. Tinjau bukti visual serta ulangi seluruh gate terdampak bila aplikasi berubah.
- [x] **Q.10** Pastikan seluruh ID sebelumnya lulus dengan berkas nyata. Periksa ulang checksum sesudah QA dan identitas SHA Git. Catat hasil review kandidat dan kesiapan pemulihan.

## R · Git dan publikasi

- [x] **R.01** Periksa kembali perubahan remote dan mekanisme deploy. Integrasikan commit aplikasi melalui jalur sah tanpa menimpa perubahan orang lain. Jika SHA hasil integrasi berbeda ulangi Q untuk SHA baru.
- [x] **R.02** Pastikan SHA aplikasi origin/main sesuai kandidat, dist identik, akun dan project smartgridtwin-com tepat. Segarkan ID deployment sehat, manifest dan prosedur rollback sebelum rilis.
- [x] **R.03** Deploy artefak yang diuji satu kali melalui jalur proyek. Tangkap receipt, ID, URL deployment, commit, branch produksi, waktu WIB dan status sukses. Cek status aktual sebelum mengulang upload yang tidak jelas hasilnya.
- [x] **R.04** Periksa HTTPS smartgridtwin.com/release.json, SHA dan Common Engine dari jaringan publik. Cocokkan JS, worker, CSS dan HTML kritis dengan kandidat. Rekam semua selisih edge sesuai runbook.

## S · Smoke produksi dan penutupan

- [x] **S.01** Gunakan profil bersih dan jaringan publik nyata. Simpan origin, waktu WIB, versi, screenshot beranda desktop serta mobile dan laporan request. Buka kedua CTA dan contoh A/B/C tanpa state lokal sebelumnya.
- [x] **S.02** Ulangi P0 14→4, P1 impor serta run, P2 normal/N-1, CSV lengkap dan pengukuran wajib hilang. Periksa 139,88%, 90,48%, 120 MWh dan F1 68/40.
- [x] **S.03** Ulangi penghapusan loading, penghapusan ENS, perubahan ambang dan kasus tanpa interval valid dari UI. Periksa keputusan proyek, null, larangan delta dan kontrol koreksi yang PASS pada hasil unduhan.
- [x] **S.04** C, F1 dengan tunda 15 menit memberi ENS 33/5, penurunan 35 MWh dan keputusan tetap FAIL. T1 dengan dependensi memberi 68/40. Cek kondisi sesudah transfer dan percobaan cadangan terlalu kecil.
- [x] **S.05** Jalankan sapuan 356 kasus B dan C sampai lengkap. Periksa puncak, malam, batas akhir, waktu seri dan detail kasus terpilih terhadap run tunggal. Jalankan pembatalan terpisah tanpa merusak arsip.
- [x] **S.06** Jalankan tiga kisi normal B sampai selesai. Cek 3,3/3,4 MW, 33/34 MW, 168/169 unit serta aset pembatas. B pada N-1 ketat gagal termasuk nol. Buka kandidat desain tersimpan.
- [x] **S.07** Unduh CSV dan JSON baru, buka paket di profil bersih kedua, cek hash, replay dan impor snapshot P2. Periksa penanda privasi pada seluruh alur.
- [x] **S.08** Smoke delapan studi, EV, lab, panduan, metodologi, kampanye, microgrid dan reload checkpoint. Periksa kesalahan JS, aset, navigasi keyboard dan tampilan 360/390 px.
- [x] **S.09** Periksa ulang SHA publik setelah smoke. Jika regresi terkonfirmasi jalankan pemulihan sesuai runbook, verifikasi domain pulih, perbaiki, ulangi Q/R/S pada SHA berikutnya. Jika sehat catat rollback tidak diperlukan dan targetnya.
- [x] **S.10** Validasi seluruh bukti dan tulis release-summary.json. Isi checklist dengan rujukan, angka aktual, identitas build dan waktu. Serahkan laporan akhir, rute, batas studi dan bukti. Tutup Goal hanya saat seluruh syarat selesai.
