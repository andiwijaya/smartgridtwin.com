# Arunika · Checklist P3.1 + P4A + P4B + P4C + P4H

**Status produksi 150/150 terverifikasi** · 12 Desember 2026 WIB · [Laporan rilis dan bukti](ARUNIKA_P4_RELEASE.md) · [Rencana dan kontrol numerik](ARUNIKA_P4_IMPLEMENTATION_PLAN.md) · [Runbook Goal](ARUNIKA_P4_GOAL.md)

Build aplikasi `2bb08c009f31feb75870dc32c3ff69baaef0e066` · [Produksi](https://smartgridtwin.com/) · [Deployment](https://9670ea11.smartgridtwin-com.pages.dev/) · 76/76 tes unit, 8/8 suite kandidat dan 7/7 suite produksi. Indeks per ID tersimpan di `qa/arunika-p4/run01/evidence-index.json`. Bukti lintas fase untuk I, A, B, C dan H merujuk hasil kandidat final. Direktori fase juga menyimpan percobaan pengembangan.

Centang hanya sesudah pemeriksaan aktual dan bukti tervalidasi. ID stabil. Setiap ID boleh memerlukan banyak skenario. Jangan menukar satu butir dengan satu tes. Simpan daftar percobaan, aset, input, ekspektasi, aktual, alasan, waktu WIB, build, origin dan checksum di `qa/arunika-p4/<run>/evidence-index.json`. Setiap syarat di dalam satu butir wajib terpenuhi. FAIL yang benar pada desain bermasalah adalah hasil tes yang diharapkan.

| ID | Fase | Butir | Total kumulatif | Direktori bukti utama |
|---|---|---:|---:|---|
| 0.01–0.08 | Acuan dan kesiapan | 8 | 8 | `baseline/` |
| I.01–I.18 | P3.1 · Integritas keputusan | 18 | 26 | `integrity/` |
| A.01–A.22 | P4A · Usulan gabungan dan pembatas | 22 | 48 | `planning/` |
| B.01–B.22 | P4B · Pemulihan dan ketahanan | 22 | 70 | `restoration/` |
| C.01–C.24 | P4C · Validasi, temuan dan laporan | 24 | 94 | `review/` |
| H.01–H.14 | P4H · Beranda dan pengalaman engineer | 14 | 108 | `home/` |
| Q.01–Q.14 | Kandidat rilis dan mutu lintas versi | 14 | 122 | `candidate/` |
| R.01–R.08 | Integrasi dan publikasi | 8 | 130 | `release/` |
| S.01–S.20 | Smoke produksi dan penutupan | 20 | 150 | `production/` |

Untuk setiap kasus negatif pulihkan hanya penyebab yang diuji dan jalankan kontrol positif. Periksa UI, keputusan internal, ekspor, arsip dan replay yang relevan. Bukti lama dipertahankan bila perubahan SHA mewajibkan pengujian ulang. Sumber otoritatif status akhir adalah indeks beserta dokumen ini setelah validasi.

## 0 · Acuan dan kesiapan

- [x] **0.01** Baca instruksi repo dan tiga dokumen P4. Catat HEAD, main, branch, diff, file pengguna dan keputusan integrasi tanpa menimpa pekerjaan lain.
- [x] **0.02** Ambil manifest domain, ID Pages, SHA aplikasi, versi engine, solver, evaluator dan skema. Bedakan commit dokumentasi dan aplikasi. Catat perbedaan terhadap audit.
- [x] **0.03** Verifikasi akses Git, registry, Node, Playwright, browser, Wrangler dan proyek smartgridtwin-com. Pastikan tersedia deployment sehat dan cara memulihkannya tanpa perubahan DNS.
- [x] **0.04** Periksa ZIP audit dan SHA-256 atau rekonstruksi fixture dari build audit. Validasi 30 pasangan JSON/CSV, indeks dan 10 kontrol OpenDSS. Catat asal setiap berkas.
- [x] **0.05** Bekukan proyek P1, project/2, review/1, proyek P2.1, planning/1, snapshot parsial, hasil pengukuran dan basis yang berbeda. Simpan checksum sebelum migrasi.
- [x] **0.06** Jalankan unit, build dan tujuh suite kandidat P3 yang tersedia. Simpan perilaku, kegagalan awal, ukuran, waktu dan gambar pada empat lebar layar. Uji delapan studi lama.
- [x] **0.07** Reproduksi F01–F07 pada versi audit dengan kontrol berpasangan. Bekukan hasil gabungan, 1.068 kasus, 267 perbaikan, 89 tetap dan contoh pelanggaran ganda.
- [x] **0.08** Buat direktori run unik, indeks bukti, matriks ID ke tes, log asumsi dan checkpoint. Uji membaca ulang checkpoint, hash rusak ditolak dan percobaan sebelumnya tetap utuh.

## I · P3.1 · Integritas keputusan

- [x] **I.01** F01. Jalankan B di Pabrik 0–3,4 MW langkah 0,3. Kunci 12 titik reguler sampai 3,3 ditambah satu target 3,4. Target FAIL pada 100,0584% dan opsi 40 MVA tidak diberi label cukup.
- [x] **I.02** F01. Langkah 0,1 memberi 35 titik tanpa duplikasi. Uji pula min=max, min bukan nol, target 3,3 PASS, presisi desimal, unit EV bulat dan batas 501 titik. Jumlah evaluasi sesuai pratinjau.
- [x] **I.03** F01. Batalkan sebelum target atau paksa target tidak konvergen. Tidak ada kelulusan, rating minimum atau klaim optimum berdasarkan baris terakhir. Sertakan target diminta dan dihitung di ekspor.
- [x] **I.04** F02. Reproduksi Beban → PLTS Q negatif → Beban. Hasil standar tetap 3,3 MW dan 3,4 FAIL. Pastikan arah Q pada UI, input kanonik dan laporan sama.
- [x] **I.05** F02. Uji arah Q eksplisit positif dan negatif pada 3,4 MW. Periksa ±1,11753 MVAr dan 100,0584% vs 98,4147%. PF 1 memberi Q nol. Kontrol tersembunyi tidak memengaruhi solver.
- [x] **I.06** F02. Uji seluruh transisi beban, EV dan PLTS, termasuk profil, jadwal terkelola, ekspor, curtailment, reload, salin, impor paket lama dan replay. Jelaskan beda hasil lama secara eksplisit.
- [x] **I.07** F03. Setelah membandingkan 3,4 MW, ubah ke 6 MW. Tabel ditandai usang atau dilepas, tindakan memilih dan menyalin tertahan. Hitung ulang, cocokkan target aktif.
- [x] **I.08** F03. Ubah satu per satu bus, revisi, PF, profil, cakupan, durasi, hash navigasi dan opsi desain. Tolak hasil terlambat sesudah batal, termasuk bila run kedua sudah selesai.
- [x] **I.09** F04. Impor 96 faktor nol dan kisi 0–100 MW langkah 10. Tampilkan puncak serta energi tambahan nol. Tahan klaim 100 MW, kelayakan positif dan ranking.
- [x] **I.10** F04. Bedakan x=0, satu interval aktif, profil valid, PV dipangkas penuh, EV tanpa waktu efektif dan CSV invalid. Periksa energi nyata dan alasan setiap kasus.
- [x] **I.11** F05. “Salin jaringan” mempertahankan permintaan normal 34 MW pada 17.00. “Simpan usulan lengkap” untuk 3,3 MW menghasilkan 37,3 MW dengan Q tambahan dan referensi induk yang benar.
- [x] **I.12** F05. Buka hasil simpan di tab baru dan profil bersih dari ekspor. Replay tidak menggandakan tambahan. Mengubah turunan tidak mengubah proyek asli atau arsip.
- [x] **I.13** F06. Uji 1 EV, 7 kW, 17.00–21.00, target 88 kWh. Jaringan normal memenuhi, ENS jaringan nol, energi 28 kWh, defisit 60 kWh, kandidat FAIL. Tampilkan pada satu bidang pandang.
- [x] **I.14** F06. Ganti hanya charger ke 22 kW. Periksa 88 kWh, defisit nol dan kandidat memenuhi. Putus suplai dalam jendela uji dan cek defisit aktual tanpa hitung ganda.
- [x] **I.15** F07. Sapuan C memberi maksimum total 33 MWh pada F1 17.00 dari 18 seri. Maksimum kritis 5 MWh pada F-KOTA 17.00 dari 48 seri. Klik keduanya menuju detail berbeda yang benar.
- [x] **I.16** F07. Verifikasi seri minimum tegangan dan maksimum loading, urutan stabil, pembagi nol, kehilangan data, status parsial dan kasus T1 tanpa cabang aktif. Jangan menyatakan cakupan loading penuh bila kosong.
- [x] **I.17** Jalankan kontrol P2.1 satu per satu termasuk hapus loading/ENS, ambang 150%, syarat belum ditinjau, pengecualian wajib, observasi salah atau hilang, 0/96, 4/8 dan ENS nol sah. Periksa kontrol koreksi PASS yang valid.
- [x] **I.18** Lengkapi matriks F01–F07 dengan kasus negatif dan koreksi, hasil UI, JSON, CSV, pembukaan hasil dan replay. Validasi keluaran ditahan pada input ditolak. Catat semua ID terkait dan cegah regresi sebelum A.

## A · P4A · Usulan gabungan dan pembatas

- [x] **A.01** Sediakan navigasi terpadu. Pilihan proyek, revisi, usulan dan run konsisten dari ringkasan, diagram dan register aset sampai studi. Uji kembali, refresh dan mode contoh tanpa proyek aktif.
- [x] **A.02** Buat model usulan berversi. Kunci basis asal, identitas lapisan, kebijakan dan target layanan. Simpan revisi induk/turunan dengan alasan dan hash. Uji perubahan, duplikat, hapus dari draf dan pemulihan.
- [x] **A.03** Editor mendukung beberapa beban, PV dan kelompok EV serentak pada bus sama dan berbeda. Uji referensi salah, ID ganda, unit tidak cocok, PF invalid dan batas minimum/maksimum.
- [x] **A.04** Impor 96 titik per lapisan dengan zona eksplisit, P/Q atau faktor, sumber dan satuan. Uji duplikat setelah konversi zona, baris hilang, NaN, jam di luar horizon dan pembatalan. Pertahankan data lama.
- [x] **A.05** Pisahkan permintaan bruto, P/Q neto, pasokan, impor/ekspor, rugi, layanan dan ENS per beban. Periksa neraca setiap interval untuk normal, aliran balik dan bus terisolasi.
- [x] **A.06** Uji PV tersedia = terpakai + dipangkas. Bedakan batas ekspor sumber, aliran balik cabang dan pemangkasan akibat isolasi. Uji Q bertanda, malam, pemangkasan diizinkan dan terlampaui.
- [x] **A.07** Uji EV 7/22/50 kW, kebersamaan 0 dan 1, pecahan, jumlah bulat, daya, energi, tenggat dan jam sambung. Jadwal terkelola 88 kWh tidak mengarang kelonggaran pada 22 kW × 4 jam.
- [x] **A.08** Bandingkan EV fleksibel 44 kWh langsung dan terkelola pada jendela lebih panjang dan permintaan sama. Periksa pergeseran puncak, batas simultanitas, energi terkirim dan pengulangan deterministik.
- [x] **A.09** Jalankan target tetap, pencarian satu variabel dengan lapisan lain terkunci dan daftar kombinasi eksplisit. Jalankan normal, N-1 jendela dan sapuan. Cek biaya komputasi, progres, batas dan pembatalan.
- [x] **A.10** Uji pencarian tidak monoton, beberapa rentang lulus, seluruh kisi lulus, hanya nol lulus, nol gagal, hasil parsial dan titik tidak diketahui. Bandingkan dengan enumerasi kecil tanpa cache.
- [x] **A.11** Kontrol B terpisah. Beban 61 kandidat 3,3/3,4 MW, PV 41 kandidat 33/34 MW AC dan EV 181 kandidat 168/169. Periksa nilai mentah, waktu 17.00 atau 10.00, arah dan pembatas.
- [x] **A.12** Buat usulan 3,3 MW dari UI tanpa merakit CSV gabungan. Cari 0–180 EV 22 kW. Periksa 3 PASS di 99,94465% dan 4 FAIL di 100,00106% pada F1 dan T1.
- [x] **A.13** Pilih 168 EV bersama 3,3 MW. Periksa 40,996 MW, ENS normal nol, FAIL, F-PABRIK 112,91454%, F1 dan T1 109,30733%. Semua tiga pelanggaran tersedia bersama.
- [x] **A.14** Tambahkan PLTS 1 MW 10.00–14.00. Uji ketersediaan 4 MWh dan puncak 17.00 masih sama. Pindahkan PV ke bus lain, jalankan ulang dan cocokkan profil P/Q serta aliran cabang.
- [x] **A.15** Tampilkan seluruh pelanggaran per syarat, kasus, interval dan aset. Bedakan seri, pertama, terburuk, durasi kumulatif serta berkelanjutan. Periksa batas bawah, batas atas dan arah margin.
- [x] **A.16** Uji filter menurut tingkat dampak, aset, waktu, skenario dan keputusan. Telusuri tabel → diagram → interval → bukti → kembali. Ekspor lengkap tetap mencakup temuan di luar filter.
- [x] **A.17** Uji 3,4 MW dengan hanya T1 48 MVA. F1 tetap FAIL. Ubah juga F1 menjadi 48 MVA, maksimum sekitar 94,82544%. Pertahankan impedansi dan rekam diff desain.
- [x] **A.18** Pada 3,3 MW + 168 EV naikkan hanya F-PABRIK menjadi 24 MVA. F1/T1 tetap melanggar. Naikkan keduanya menjadi 48 MVA. Normal 94,09545% memenuhi, N-1 puncak gagal termasuk F-KOTA 40 MWh.
- [x] **A.19** Kunci pembandingan pada sasaran layanan sama. Uji perubahan permintaan, tenggat, prioritas, ambang, bukti, cakupan dan pemetaan. Bedakan perubahan jadwal yang sah dari penurunan kebutuhan terselubung.
- [x] **A.20** Tampilkan kapasitas tersisa, rugi, ENS, margin, defisit, pemangkasan dan biaya opsional per alternatif. Tanpa biaya sebanding jangan simpulkan termurah. Uji mata uang atau basis tahun berbeda.
- [x] **A.21** Promosikan kandidat lengkap ke revisi proyek dan jalankan baseline wajib. Pencarian saja tetap UNKNOWN pada tingkat proyek. Periksa keputusan terkait observasi serta riwayat input lama.
- [x] **A.22** Ekspor usulan gabungan, buka pada profil bersih dan replay. Periksa seluruh aset pembatas, hash, interval, satuan dan angka identik. Verifikasi batal dan cache tidak mencemari run berbeda.

## B · P4B · Pemulihan dan ketahanan

- [x] **B.01** Bangun editor beberapa sumber, penghubung, bus, grup prioritas, beban awal, dependensi dan ketersediaan. Tampilkan pohon suplai per keadaan dan asal asumsi.
- [x] **B.02** Validasi ID, rating, impedansi, batas, jam, dependensi tidak dikenal atau melingkar, penghubung duplikat dan referensi terputus. Gagal validasi tidak mengubah desain terakhir.
- [x] **B.03** Uji komponen bersumber tunggal, komponen tanpa sumber, siklus, dua sumber aktif, jalur melalui aset lepas dan satu beban dilayani ganda. Tolak topologi tak didukung dan laporkan penyebab.
- [x] **B.04** Uji urutan prioritas dan pemulihan parsial. Dua kelompok Pabrik tetap berjumlah 14 MW dengan Q dan kewajiban sama. Bandingkan permintaan per pelanggan sebelum dan sesudah pemecahan.
- [x] **B.05** Pecah waktu pada batas profil dan kejadian detik bulat. Uji awal, akhir eksklusif, kejadian bersamaan, pergantian profil, 24.00, tunda melewati akhir gangguan serta input waktu negatif.
- [x] **B.06** Uji C pada F1 dengan tunda 0, 90 detik, 15, 30 dan 120 menit. ENS total 28, 28,5, 33, 38 dan 68 MWh. Periksa kritis, durasi dan neraca tanpa pembulatan interval.
- [x] **B.07** Reproduksi kontrol C pada S2 dan TIE 25 MVA. Cek 20 MW Kota, PF 0,98, 0,992878 p.u., 593,35881 A, 82,21821% dan rugi 0,1056224 MW terhadap referensi dua bus.
- [x] **B.08** Uji sumber terlalu kecil, penghubung terlalu kecil, beban awal, tegangan rendah, konvergensi gagal dan kapasitas reaktif terbatas satu per satu. Tolak manfaat transfer yang tidak sah.
- [x] **B.09** Uji F1, T1, F-KOTA dan F-PABRIK 17.00 pada C. Periksa 33/5, 33/5, 5/5 dan 28/0 MWh. S2 dan TIE 50 MVA tetap 33/5 pada F1 bila hanya menjangkau Kota.
- [x] **B.10** Uji T1 dan S2 dependen memberi 68/40. Kembalikan independensi sehingga 33/5. Uji sumber selalu tidak tersedia dan S2 hilang pada 70–71 memberi 43/15. Verifikasi putus ulang dan pulih berkelanjutan.
- [x] **B.11** Sediakan alternatif D yang dapat diedit. Pada F1 uji jalur Pabrik independen 7 MW setelah 15 menit. Verifikasi kelayakan tiap pulau dan 20,75/5 MWh. Uji satu kendala yang menahan pemulihan.
- [x] **B.12** Uji E dengan 14 MW setelah 15 menit. Bila layak dapatkan 8,5/5 MWh. Tunda nol pada kedua sumber memberi kontrol ENS 0/0 yang sah. Periksa syarat proyek lain secara terpisah.
- [x] **B.13** Uji F dengan penyimpanan ekuivalen Kota sejak awal gangguan. Cek energi AC 5 MWh, pengurangan DC 5/0,95 MWh, batas MVA, SOC serta perpindahan ke S2. Target 3,5/0 MWh tetap melanggar ENS total.
- [x] **B.14** Uji baterai kehabisan energi di tengah interval, batas daya, minimum SOC, efisiensi, waktu isi ulang dan larangan pengisian bersamaan. Tidak ada energi gratis selama kejadian berulang.
- [x] **B.15** Tambahkan EV fleksibel dan PV pada alternatif F. Periksa permintaan tetap, produksi yang dapat digunakan, layanan selama pemulihan, defisit saat tenggat dan tidak ada ekspor dari komponen tanpa sumber.
- [x] **B.16** Periksa daya per sumber dan beban, rugi per jalur, ENS kritis subset total dan konservasi energi tiap tahap. Uji sebagian interval gagal hitung dan subtotal valid dengan pelanggaran terpisah.
- [x] **B.17** Tampilkan garis waktu sebelum, awal, perubahan, pemulihan, gangguan ulang dan akhir. Sinkronkan diagram, aliran, pasokan, kelompok padam dan status tiap detik kejadian dengan tabel dan CSV.
- [x] **B.18** Ulangi A/B/C masing-masing 356 kasus dan hitung ENS langsung dari profil. Periksa 34/322 per desain, 267 pasangan membaik, 89 tetap, nol memburuk dan nol berubah status.
- [x] **B.19** Jalankan D/E/F untuk seluruh waktu mulai. Periksa denominator aktual per aset, pasangan sebanding dan tambahan tak berpasangan. Pisahkan keadaan sumber siaga dan kegagalan bersama. Jangan menyembunyikan pengecualian.
- [x] **B.20** Uji indikator tahunan tanpa parameter, pelanggan ganda, bobot invalid, horizon tak didukung dan frekuensi kosong. Tahan angka tahunan, tampilkan parameter yang belum tersedia.
- [x] **B.21** Kontrol sintetis 100 pelanggan, 20 terputus sekali selama 30 menit, ENS 1 MWh per kejadian, dua kejadian/tahun dan bobot 1. Periksa SAIFI 0,4, SAIDI 12 menit/pelanggan/tahun, EENS 2 MWh/tahun. Uji bobot jam ganda.
- [x] **B.22** Buka arsip dan replay D/E/F pada profil bersih. Cek dependensi, alasan pilihan, waktu, energi, urutan, hash serta status. Uji pembatalan sapuan tanpa mengklaim semua kasus selesai.

## C · P4C · Validasi, temuan dan laporan

- [x] **C.01** Buka CSV tegangan dan arus lama. Buktikan konversi V/kV dan A/kA, pasangan waktu serta residual sama. Pertahankan kaitan ke kasus dan revisi asal.
- [x] **C.02** Impor P, Q bertanda dan status diskret. Uji kW/MW, kvar/MVAr, arah cabang, titik pengukuran, zona, tanggal dan status berubah di antara dua sampel profil.
- [x] **C.03** Uji duplikat setelah konversi zona, unit salah, aset salah, kejadian salah, nilai tak hingga, timestamp di luar jendela dan kanal hilang satu per satu. Simpan alasan serta jumlah penolakan.
- [x] **C.04** Catat alat, sumber asli, hash normalisasi, resolusi, kalibrasi, toleransi, waktu dan asal. Uji alat kedaluwarsa, resolusi tak cukup dan bukti bertentangan. Periksa koreksi sah.
- [x] **C.05** Pisahkan data sintetis dan observasi lapangan. Syarat yang meminta lapangan tidak dapat dipenuhi oleh data sintetis atau perubahan mode tampilan. Uji bukti hilang menghasilkan UNKNOWN dan pelanggaran sah tetap FAIL.
- [x] **C.06** Tampilkan n wajib, tersedia, ditolak, dipasangkan dan hilang per kanal. Uji pengukuran pada bus terisolasi dan interval gagal. Jangan mengisi nol atau menginterpolasi tanpa deklarasi.
- [x] **C.07** Kontrol simulasi [10,10,10], terukur [9,10,12]. Verifikasi residual [−1,0,2], bias 1/3, MAE 1, RMSE √(5/3), maksimum 2 pada titik ketiga dan R² −1/14. Uji varians nol serta n=1.
- [x] **C.08** Tampilkan kurva aktual dan model, residual per jam, agregasi per aset dan satuan. Ekspor data penuh. Untuk status gunakan matriks kecocokan dan keterlambatan transisi dengan ketidakpastian jam.
- [x] **C.09** Pisahkan kalibrasi dan validasi kronologis. Contoh 64 interval pertama untuk fit, 32 terakhir untuk uji. Ubah hanya data akhir dan pastikan parameter hasil fit tidak ikut berubah.
- [x] **C.10** Uji pemulihan skala beban sintetis 1,05 dari rentang 0,90–1,10 langkah 0,01 dengan parameter lain terkunci dan data informatif. Verifikasi profil, batas, skor dan asal setiap titik.
- [x] **C.11** Uji faktor impedansi secara terpisah, parameter gabungan tidak teridentifikasi, solusi di batas, data kurang, batas tidak valid dan galat periode uji memburuk. Jangan menerapkan perubahan otomatis.
- [x] **C.12** Simpan fit sebagai revisi eksplisit dan cek kontrak permintaan, syarat dan data asli tetap utuh. Laporkan metrik sebelum/sesudah. Hasilkan analisis sensitivitas berulang dengan rentang, seed dan asumsi tercatat.
- [x] **C.13** Buat register temuan seluruh aset, termasuk F-PABRIK, F1 dan T1 sekaligus. Simpan persyaratan, run, dampak, penyebab, bukti, status dan alasan tingkat keparahan tanpa duplikasi pada reload.
- [x] **C.14** Uji penugasan pemilik, tenggat, tindakan, catatan dan transisi Terbuka → Ditangani → Menunggu uji ulang. Riwayat dan ekspor menunjukkan siapa yang dicatat secara lokal serta waktu.
- [x] **C.15** Uji setiap penutupan yang harus ditolak karena run lama, aset berbeda, beban dikurangi, pengukuran kosong, aturan dilonggarkan, cakupan parsial dan hasil gagal. Periksa UI, penulis keputusan, JSON dan laporan.
- [x] **C.16** Kontrol penutupan sah. F1 normal teratasi pada B, kehilangan layanan Kota tetap terbuka di C. Target gabungan hasil penguatan normal tidak menutup N-1. Tampilkan bukti sebelum/sesudah.
- [x] **C.17** Ganti revisi, bukti, parameter, syarat dan topologi secara terpisah setelah penutupan. Buka kembali temuan terdampak, pertahankan histori dan keputusan tak terkait. Uji penghapusan aset tanpa pemetaan.
- [x] **C.18** Tolak penulisan dari tab dengan snapshot lama. Impor identik dan perubahan kosmetik tidak menggandakan temuan atau membatalkan bukti sah. Uji pembukaan ulang setelah konflik.
- [x] **C.19** Sediakan ringkasan keputusan dengan cakupan, syarat gagal, bukti kurang, tindakan berikut dan risiko tersisa. Uji proyek tanpa temuan tetapi belum diuji. Jangan mengubah ketiadaan temuan menjadi PASS.
- [x] **C.20** Bangun 13 bagian laporan sesuai rencana dari snapshot tunggal. Cocokkan keputusan, batas, seluruh pelanggaran, jam, asal data, riwayat, versi dan lampiran. Tampilkan alasan pada bagian kosong.
- [x] **C.21** Unduh HTML mandiri yang aman untuk dibuka luring dan cetak ke PDF. Tinjau visual halaman depan, diagram, tabel panjang, pergantian halaman dan lampiran. Periksa teks tidak terpotong dan unit berulang.
- [x] **C.22** Verifikasi CSV dan paket JSON dapat direkonsiliasi ke laporan melalui ID dan hash. Uji pindah profil, snapshot tanpa hitung ulang, replay ID baru, perbandingan versi serta riwayat saat bukti diganti.
- [x] **C.23** Tambahkan sepuluh snapshot OpenDSS, aliran balik, pulau cadangan dan batas EV sebagai tes numerik beku dengan input, versi, toleransi dan prosedur regenerasi independen. Pertahankan empat pembanding lama.
- [x] **C.24** Jalankan kasus akhir menyeluruh dari impor atau pembuatan usulan → gangguan → tindakan → bukti → uji ulang → laporan → buka di profil kedua. Pisahkan keberhasilan perangkat lunak dari validasi lapangan.

## H · P4H · Beranda dan pengalaman engineer

- [x] **H.01** Pertahankan identitas visual, satu judul, pengantar, diagram 20 kV dan dua jalur utama menuju workspace serta studi. Berikan label contoh sintetis, zona WIB, unit dan batas interpretasi sejak awal.
- [x] **H.02** Uji pemilih A/B/C/D, F1/T1 dan tunda 0/15/30 menit yang relevan. Opsi tidak berlaku diberi penjelasan. Cek semua kombinasi sah terhadap engine studi saat build.
- [x] **H.03** Uji diagram satu garis pada kondisi sebelum, awal, setelah pemulihan dan akhir. Tunjukkan aliran, jalur terputus, pelanggan, daya, keterangan teks dan legenda yang tidak bergantung pada warna.
- [x] **H.04** Periksa 139,88% dan 90,48% normal, 68 → 33 dan 40 → 5 MWh pada F1 17.00–19.00, pulih pertama 17.15 dan status masih melanggar. Tampilkan hasil D hanya dari simulasi terverifikasi.
- [x] **H.05** Sajikan contoh kapasitas 168 → 3 charger ketika beban bertambah 3,3 MW dengan asumsi waktu, simultanitas, daya, batas dan status normal. Tautkan langsung ke studi gabungan siap dijalankan.
- [x] **H.06** Uji tombol “Uji tunda 15 menit”, studi gangguan lain dan ekspansi. Periksa revisi contoh, parameter, jam dan nilai identik sesudah buka ulang, kembali, ubah pilihan dan simpan salinan.
- [x] **H.07** Sediakan akses Validation Lab serta contoh laporan. Tautan membuka contoh sintetis siap ditinjau tanpa menulis proyek pengguna. Uji bookmark valid, parameter tak dikenal dan dua tab.
- [x] **H.08** Implementasikan pencarian lokal studi dan dokumentasi dengan kata kunci termasuk N-1, pemulihan, ENS, kapasitas, EV, PLTS dan validasi. Periksa hasil kosong, fokus, keyboard dan privasi kueri.
- [x] **H.09** Jelaskan metode P2, P3 dan P4, model seimbang, batas waktu, P/Q, asumsi BESS, makna status, pengukuran, sumber acuan dan ketidakpastian. Tiap angka utama memiliki rute reproduksi.
- [x] **H.10** Perbarui metadata berbagi dan OG dengan diagram engineering, URL absolut dan teks alternatif. Periksa canonical, judul, status HTTP, sitemap serta tautan lama dan fragmen.
- [x] **H.11** Uji 360, 390, 768 dan 1360 px, pembesaran 200%, sentuhan, kontras, navigasi keyboard, fokus, reduced motion dan pembaca layar melalui label serta status. Tinjau screenshot. Status utama tampak tanpa gulir horizontal.
- [x] **H.12** Uji beranda tanpa JavaScript dan tanpa WebGL. Pertahankan ringkasan terverifikasi, CTA, diagram dan tabel alternatif. Tampilkan instruksi yang jujur untuk perhitungan interaktif.
- [x] **H.13** Uji EV rumah 11,60 → 4,40 kW untuk 12 kWh, delapan studi, empat tautan bermain, lab, panduan, kampanye, mikrogrid dan privasi. Empat event lama tepat sekali pada harness lokal.
- [x] **H.14** Bandingkan median tiga muat dingin desktop dan mobile, byte awal serta waktu tampilan utama dengan baseline pada perangkat sama. Tidak memuat 3D atau engine berat di awal. Selidiki dan perbaiki regresi material.

## Q · Kandidat rilis dan mutu lintas versi

- [x] **Q.01** Buat suite browser P4 dan validator rilis P4 sesuai panduan Goal. Daftarkan perintah di package.json dan README. Pertahankan kompatibilitas validator P3 dan uji validator dengan bukti salah.
- [x] **Q.02** Kunci commit kandidat bersih dan versi toolchain. Instal dari lockfile bila diperlukan. Jalankan npm test termasuk regresi lama, acuan independen dan semua kasus tambahan. Tidak ada tes wajib dilewati.
- [x] **Q.03** Bangun dist sekali pada SHA kandidat. Catat manifest lengkap dan periksa file terlarang, engine, worker, stylesheet, gambar, endpoint, rute dan SHA release.json. Pastikan qa serta data pribadi tidak tersalin.
- [x] **Q.04** Jalankan delapan suite kandidat lewat jalur dalam runbook, termasuk pengukuran analitik lokal. Periksa exit code, laporan, jaringan yang dimaksud, error browser, unduhan, pengujian aktual dan screenshot.
- [x] **Q.05** Verifikasi matriks I, A, B, C dan H pada kandidat final. Periksa seluruh uji negatif dan koreksi, termasuk tombol, penulis keputusan, ekspor, laporan, snapshot dan replay yang relevan.
- [x] **Q.06** Buka fixture lama studi, proyek P1, P2, review, P2.1 dan P3 lengkap/parsial. Uji migrasi IndexedDB profil berisi data, pembatalan migrasi dan idempotensi. Hash berkas asal tidak berubah.
- [x] **Q.07** Uji portabilitas paket lengkap dan terpartisi, termasuk hash, urutan, bagian hilang, duplikat, referensi salah, status bertentangan walau checksum dihitung ulang, versi asing dan batas ukuran.
- [x] **Q.08** Uji dua tab, kuota penuh, penutupan saat menyimpan, batal impor/unduh, konflik dan ekspor pemulihan. Jangan menyatakan data tersimpan bila hanya berada di memori. Uji pembukaan versi lama setelah simulasi rollback.
- [x] **Q.09** Masukkan penanda sintetis pada proyek, aset, alat, catatan, biaya, kueri dan profil. Pantau URL, body, header, referrer, telemetry dan laporan luring. Uji karakter khusus, teks markup dan formula CSV sebagai data.
- [x] **Q.10** Ukur 79 cabang × 89 waktu mulai, 501 kandidat dan sampel gabungan terenumerasi. Rekam memori, durasi, ukuran, progres dan respons pembatalan ≤2 detik. Buktikan run baru bebas hasil sisa.
- [x] **Q.11** Tinjau desktop, ponsel, keyboard, grafik, hasil cetak serta laporan tanpa jaringan. Periksa kasus panjang dan aksesibilitas. Uji tampilan beranda serta contoh terhadap engine final.
- [x] **Q.12** Cocokkan hasil OpenDSS dan perhitungan energi independen dengan angka kontrol pada artefak final. Uji pembulatan dekat batas, termasuk 3 vs 4 EV, serta kontrol berselisih yang wajib terdeteksi.
- [x] **Q.13** Bandingkan manifest dist sebelum/sesudah semua uji. Simulasikan kegagalan publikasi serta pemulihan secara terisolasi tanpa mengubah produksi. Periksa target rollback dan ketahanan data pengguna.
- [x] **Q.14** Validasi 122 ID pra-rilis, bukti, hash, origin dan hasil final. Catat status layak rilis hanya bila lengkap. Jika SHA integrasi berubah, ulangi Q dan kaitkan ulang seluruh bukti fungsional ke SHA baru.

## R · Integrasi dan publikasi

- [x] **R.01** Periksa diff, berkas yang dilacak, rahasia, aturan branch dan pemicu rilis. Ambil main terbaru. Integrasikan perubahan lain dengan aman tanpa force push. Ulangi kandidat jika isi atau SHA berubah.
- [x] **R.02** Integrasikan perubahan ke origin/main melalui jalur repo. Catat SHA hasil, SHA teruji dan identitas build. Jika hasil merge berbeda, ulangi Q pada commit sebenarnya sebelum promosi terkontrol.
- [x] **R.03** Segarkan status Cloudflare Pages smartgridtwin-com, branch produksi main, domain, deployment aktif sehat dan ID rollback. Pastikan tidak ada rilis lain yang akan tertimpa.
- [x] **R.04** Periksa ulang checksum artefak teruji, hasil validator pra-rilis dan izin deploy. Pastikan hanya satu jalur publikasi. Jika auto-deploy aktif, kendalikan verifikasi sebelum pemicu dan pantau deployment yang sudah dimulai.
- [x] **R.05** Publikasikan artefak teruji atau verifikasi deployment otomatis yang ekuivalen. Simpan receipt tersanitasi, ID, URL, SHA, waktu WIB, status aktual dan respons saat retry.
- [x] **R.06** Verifikasi deployment URL dan domain kanonik lewat HTTPS. Periksa release.json, engine, HTML, JS, CSS, worker, OG dan contoh publik terhadap hash kandidat. Dokumentasikan hanya transformasi edge yang dibuktikan.
- [x] **R.07** Pastikan build lama tidak tercampur dengan aset baru. Uji muat dingin, reload dan navigasi tab. Jika terjadi masalah, jalankan prosedur pemulihan di runbook dan verifikasi ulang.
- [x] **R.08** Kunci ID rilis untuk smoke, konfirmasi 130 ID sampai R, origin produksi, profil sementara bersih dan penyimpanan bukti baru. Jangan menganggap preview sebagai produksi.

## S · Smoke produksi dan penutupan

- [x] **S.01** Ambil manifest awal di https://smartgridtwin.com. Cek HTTPS, SHA kandidat, deployment, transport jaringan dan versi engine. Gunakan profil sementara terpisah, tanpa proxy preview atau mock aplikasi.
- [x] **S.02** Jalankan tujuh suite browser produksi. Simpan log terpisah per suite, laporan, daftar skenario, exit code dan kesalahan. Jangan mengirim event analitik sintetis ke layanan publik.
- [x] **S.03** Periksa beranda desktop dan mobile 360/390 px, CTA, pencarian, OG, diagram, navigasi keyboard serta tautan lama. Buka A–D dan uji F1/T1 dengan tunda yang dipilih sampai ke studi sesuai konteks.
- [x] **S.04** F01. Target 3,4 langkah 0,3 dan 0,1 keduanya gagal. Target 3,3 memenuhi. Periksa tabel pilihan, bukti tepat pada target dan tidak ada rekomendasi rating keliru.
- [x] **S.05** F02–F03. Ulangi PLTS Q negatif → Beban, pastikan 3,3 dan nilai Q benar. Ubah target sesudah membandingkan. Pastikan hasil lama tidak bisa dipakai sebagai target baru.
- [x] **S.06** F04–F07. Uji profil nol, dua jenis salinan 34/37,3 MW, defisit 60 kWh beserta koreksinya dan dua tautan maksimum berbeda. Unduh serta periksa keputusan di laporan.
- [x] **S.07** Ulangi P0 14→4 MW dan ENS 120 MWh, pembukaan P1 dan P2, kontrol wajib P2.1 yang dihapus, data hilang, 0/96, hasil parsial dan skenario koreksi yang benar-benar PASS.
- [x] **S.08** Jalankan kontrol individu B untuk tambahan beban, PLTS dan EV. Verifikasi 3,3/3,4 MW, 33/34 MW AC, 168/169 unit serta x=0 gagal pada N-1 ketat.
- [x] **S.09** Buat usulan gabungan di UI produksi. Cari 0–180 EV setelah beban 3,3 MW, cek 3 vs 4, lalu 168. Lihat tiga pembatas dan tambahkan PLTS 1 MW. Periksa waktu, Q, energi dan margin.
- [x] **S.10** Uji perbaikan satu aset vs semua aset pada kebutuhan sama. Periksa normal 94,09545%, N-1 gagal, histori dan status temuan tetap terbuka untuk risiko tersisa.
- [x] **S.11** Jalankan 1.068 kasus A/B/C. Verifikasi 34/322 per desain, 267 perbaikan, 89 tetap, seri per metrik serta kontrol 33/5, 28/0, 68/40 dan 43/15 MWh.
- [x] **S.12** Uji D/E/F pada gangguan F1, tunda 90 detik pada C, satu kegagalan dependensi dan satu batas SOC. Bandingkan ENS, waktu, P/Q serta layanan dengan acuan dan uji ulang satu sapuan alternatif baru.
- [x] **S.13** Periksa indikator tahunan saat data tidak lengkap dan kontrol sintetis berbobot. Uji pembatalan sapuan, hasil parsial tersimpan dan pengulangan dengan parameter berbeda.
- [x] **S.14** Jalankan Validation Lab dengan P/Q/V/I dan status sintetis. Periksa residual kontrol, pemisahan data akhir, bukti salah serta koreksi. Pastikan tidak ada label validasi lapangan.
- [x] **S.15** Buka temuan, catat tindakan, tolak penutupan tanpa bukti sah, jalankan koreksi, tutup temuan normal dan ganti bukti untuk memicu tinjauan ulang. Periksa histori serta N-1 yang masih gagal.
- [x] **S.16** Unduh HTML dan cetak contoh laporan 13 bagian, JSON serta CSV. Periksa kesesuaian keputusan, temuan, versi, berkas, unit dan status. Buka luring di profil kedua dan replay dengan ID baru.
- [x] **S.17** Buka proyek dan snapshot lintas versi termasuk P3 sebelum koreksi. Uji reload, dua tab, privasi penanda sintetis dan bukti ekspor tanpa data pengguna. Periksa konsistensi setelah navigasi dari beranda.
- [x] **S.18** Periksa delapan studi, EV rumah, empat tautan bermain, kampanye, lab, tutorial dan mikrogrid. Verifikasi gambar lazy setelah digulir dan checkpoint desktop/ponsel setelah buka ulang.
- [x] **S.19** Ambil ulang manifest, ID deployment dan hash aset penting. Konfirmasi versi aktif sesudah seluruh smoke, periksa hasil validator suite, selesaikan regresi dan ulangi Q/R/S bila artefak berubah.
- [x] **S.20** Tulis ringkasan produksi dan bukti penutupan, validasi 150/150, cek ulang sesudah dokumentasi, periksa arsip dan checksum. Nyatakan Goal selesai hanya saat versi teruji tetap aktif dan seluruh smoke lulus.
