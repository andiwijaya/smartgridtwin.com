# Checklist implementasi engineering SmartGridTwin

Gunakan bersama [rencana peningkatan](ENGINEERING_IMPROVEMENT_PLAN.md). Kotak dicentang setelah kriteria dilalui dan bukti dapat diperiksa. Simpan bukti per fase di lokasi yang dapat diakses dari chat atau checkout. Gunakan identitas fase dan kriteria berikut saat melaporkan hasil. Catat commit, perintah atau langkah uji, fixture dan versi mesin jika relevan, hasil, serta lokasi artefak. Fase 0–6 wajib. Fase 7 berlaku bila publikasi produksi tercantum dalam instruksi Goal.

**Bukti kandidat.** Baseline `c48f60f` dan run lokal dicatat di folder `qa/engineering-local/`, termasuk hasil Chromium empat viewport, bukti CSV/JSON, tangkapan layar, dan fixture kompatibilitas simpan. Output acuan eksternal tersimpan bersama [fixture dan toleransi](engineering/validation/reference-input.json) dan [hasil OpenDSS](engineering/validation/opendss-reference.json).

**Bukti rilis 11 Desember 2026.** Commit produksi `4f0ed994f997fabd31dc62130fd7ed619f2438a4` terverifikasi pada [manifest publik](https://smartgridtwin.com/release.json) dan deployment Cloudflare `83edaf8d-ccf9-478f-a3df-ff321d97adff`. Artefak memuat 108 berkas ber-checksum dan 25 rute sitemap. Semua 26 tes otomatis lulus. Chromium menguji delapan studi, empat viewport, ekspor dan impor JSON, serta regresi jalur lama pada domain publik. Simpanan baseline diuji terpisah. Bukti rilis lokal tersedia di `qa/engineering-production/` dan manifest artefak di `qa/engineering-release/artifact-manifest.json`.

| Kelompok bukti | Isi yang diserahkan |
| --- | --- |
| Build dan rute | Commit, versi dependensi, keluaran build dan tes, origin, daftar rute kritis, dan hasil pemeriksaan |
| Studi EV dan Arunika | Acuan, alternatif, hasil numerik, kriteria, cuplikan layar, CSV, dan JSON yang dapat diulang |
| Verifikasi model | Kasus analitis dan acuan eksternal, input, keluaran, toleransi, versi serta perintah reproduksi |
| Kompatibilitas | Bukti progres lama, akses keyboard, viewport sempit, tabel hasil tanpa WebGL, dan pemuatan beranda |
| Produksi, bila tercakup | Commit `main`, checksum artefak, deployment, bukti `/release.json`, smoke test, dan kondisi pemulihan |

## Fase 0 · Baseline

- [x] **0.1** Catat branch, commit, perubahan yang sudah ada, kebijakan repo yang berlaku, dan rute yang saat ini terdaftar. Periksa `README.md`, pipeline, dan perintah build. Gunakan commit aktual sebagai baseline.
- [x] **0.2** Jalankan `npm test` dan `npm run build`. Rekam hasil tes, build, dan versi Common Engine. Gunakan instalasi terkunci. Jika dependensi belum tersedia, ikuti jalur instalasi repo dan akses GitHub Packages yang sudah tersedia.
- [x] **0.3** Sajikan `dist/` menggunakan `npm run qa`. Buka beranda, kampanye, mikrogrid, ketiga lab, empat tutorial, artikel, dan panduan. Rekam rute judul, tombol utama, JS error yang terlihat, serta alur yang sudah bermasalah.
- [x] **0.4** Ambil tangkapan layar sebelum perubahan pada desktop dan HP potret. Catat aset awal yang dimuat. Simpan fixture anonim dari checkpoint mikrogrid dan progres kampanye yang sah untuk menguji kompatibilitas versi lama.

## Fase 1 · Beranda, metodologi, dan studi EV

- [x] **1.1** Beranda menampilkan pertanyaan studi, hasil dari fixture, dan tombol **Buka studi EV**. Pengunjung dapat menemukan studi, workspace, metodologi, belajar, kampanye, dan misi melalui tautan yang aktif. Uji tujuan dari keyboard dan ketika JS dimatikan pada beranda.
- [x] **1.2** Tautan langsung studi EV membuka profil, jadwal, kondisi awal, dan versi kasus yang sama di sesi baru. Progres versi lama pada `/microgrid/` dapat dibuka dari rute semula. Menjalankan studi baru tidak mengubah progres kampanye atau mikrogrid lama.
- [x] **1.3** Jalankan kedua kasus acuan melalui model dan UI. Acuan jam 18.00–22.00 memberi puncak `11,60 kW`, impor `40,04 kWh`, dan energi EV `12,00 kWh`. Alternatif jam 11.00–15.00 memberi `4,40 kW`, `31,29 kWh`, dan `12,00 kWh`. Baterai keduanya mulai dan berakhir `2,00 kWh`. Cocokkan nilai pada beranda, tabel hasil, dan ekspor dengan fixture yang sama.
- [x] **1.4** Pasang kriteria `≤5,00 kW` dan `≥12,00 kWh` pada studi contoh. Tampilkan puncak per 15 menit, interval puncak, profil impor sebelum dan sesudah, energi EV, kondisi baterai, dan status tiap kriteria. Uji nilai tepat di ambang dan nilai yang hanya tampak sama setelah dibulatkan.
- [x] **1.5** Jadwal dan mode baterai dapat diubah. Jadwal yang tidak memenuhi syarat mendapat pesan spesifik. Jika SOC akhir dua run berbeda, hasil membandingkan SOC awal/akhir dan menjelaskan batas interpretasi impor. Perubahan input langsung menandai hasil sebelumnya sebagai milik revisi lama.
- [x] **1.6** Unduh CSV, cocokkan jumlah interval, unit dan nilai sampel dengan UI, serta pastikan nilai dapat dibaca alat umum. Ekspor JSON dan buka kembali di sesi baru. Jalankan ulang dan bandingkan keluaran numerik serta status dengan run semula. Uji bahwa JSON rusak atau versi yang tak didukung tidak mengganti proyek aktif.
- [x] **1.7** Sediakan halaman metodologi EV dalam build dengan batas model, profil, konvensi daya dan energi, metode perbandingan, versi mesin, dan status verifikasi. Tautkan dari studi, hasil, dan beranda. Halaman terbaca tanpa kalkulasi berjalan.
- [x] **1.8** Verifikasi acuan, pembanding, form, serta ekspor ketika 3D tidak tersedia. Tabel data menyampaikan informasi yang diperlukan untuk mengambil keputusan. Gunakan hasil ini sebagai pemeriksaan selesai fase 1.

## Fase 2 · Workspace dan studi sambungan Arunika

- [x] **2.1** Rute studi fasilitas pabrik memberi akses langsung ke fixture deterministik **Pabrik Pangan Raya 14 MW**. Rute kampanye tetap membuka kampanye dan progres lama. Contoh publik, tautan langsung, dan snapshot memakai revisi studi yang sama.
- [x] **2.2** Fixture menyertakan bus, feeder, sumber, trafo, pelanggan kota dan pabrik, status sambungan, rating, impedansi, faktor daya atau P/Q, profil, basis, horizon, dan ambang studi. Seluruh nilai yang memengaruhi hasil dapat dilihat. Parameter sintetis diberi asal dan konteks.
- [x] **2.3** Diagram satu garis menggunakan ID aset model. Perubahan input dan alternatif memperbarui diagram serta hasil dari mesin yang sama. Pemilihan pelanggaran membuka aset yang tepat dan menunjukkan waktu, nilai, unit, batas, serta selisihnya. Status tersedia sebagai teks.
- [x] **2.4** Jalankan alternatif sambungan langsung. Buktikan lokasi, waktu, dan besarnya kendala. Jalankan alternatif terbatas dan buktikan perbedaan status batas listrik serta pemenuhan kontrak. Jalankan alternatif penguatan dan buktikan kapasitas layanan serta margin aset yang telah diperbarui. Gunakan input bersama dan catat perubahan tiap alternatif.
- [x] **2.5** Laporkan minimum dan maksimum tegangan bus, loading maksimum feeder/trafo, rugi daya dan energi, impor sumber, dan ENS apabila skenario memodelkannya. Verifikasi identitas metrik, aset, dan interval di UI dan ekspor. Laporan menyebut konvensi MW, MVA, p.u., dan MWh.
- [x] **2.6** Uji topologi terputus, topologi di luar cakupan radial, input tidak sah, dan solver gagal konvergen. Status komputasi dan kriteria yang tidak dapat dinilai terlihat jelas. Simulasi yang tidak lengkap tidak menghasilkan status **Memenuhi** atau rekaman nilai pengganti.
- [x] **2.7** Uji revisi model dan perbandingan acuan/alternatif setelah input berubah. Tersedia operasi membatalkan atau mencegah hasil run lama menimpa input yang lebih baru. Bukti yang sudah diekspor dapat direproduksi melalui konfigurasi asalnya.

## Fase 3 · Bukti numerik dan status metode

- [x] **3.1** Uji konversi dan basis satuan, langkah waktu, konservasi, input ekstrem dalam batas yang didukung, serta ambang tepat dan sedikit melewati. Uji run yang identik menghasilkan keluaran ekuivalen.
- [x] **3.2** Simpan dan jalankan minimal satu kasus tanpa beban, satu kasus radial kecil dengan nilai analitis independen, dan satu kasus isolasi atau penolakan konfigurasi. Cantumkan nilai yang diharapkan, hasil aktual, toleransi, dan alasannya.
- [x] **3.3** Siapkan fixture eksternal radial seimbang yang cocok dengan cakupan model. Rekam versi OpenDSS, konfigurasi, skenario operasi, parameter yang disetarakan, cara menjalankan, dan keluaran referensi yang bisa dilacak.
- [x] **3.4** Bandingkan tegangan bus, aliran daya, dan rugi daya pada fixture. Laporkan selisih tiap metrik dan toleransi sebelum menyatakan lulus. Jika ada selisih di luar toleransi, diagnosis sumbernya dan ulangi. Gunakan acuan independen setara yang terdokumentasi bila lingkungan menghalangi eksekusi acuan langsung.
- [x] **3.5** Simpan fixture dan pemeriksaan pembanding dalam jalur regresi yang bisa dijalankan kembali. Tes otomatis mendeteksi perubahan hasil di luar toleransi. Keluaran dengan acuan beku mencatat versi dan cara memperbarui referensinya.
- [x] **3.6** Metodologi menyebut versi dan cakupan kemampuan yang diuji, bukti analitis serta acuan eksternal, dan status validasi pengukuran. Kasus dengan data hilang atau solusi tidak sah tercatat. Klaim model konsisten antara halaman publik, workspace, dan ekspor.

## Fase 4 · Belajar dan tiga mode studi energi

- [x] **4.1** Beranda dan katalog menautkan **Belajar**. Halaman belajar menghubungkan `kW vs kWh`, panduan komponen, studi awal, kampanye, tiga lab, serta tutorial. Artikel lama tetap dapat dibuka lewat URL asal dan materi jalur utama tersedia dalam Bahasa Indonesia.
- [x] **4.2** Studi surya memiliki parameter PV, kapasitas dan SOC awal baterai, dan beban fleksibel yang bisa diubah. Jalankan acuan dan alternatif pada cuaca yang sama. Tunjukkan SOC minimum, energi beban kritis tak terpenuhi, rugi, dan energi PV yang tidak terpakai.
- [x] **4.3** Studi angin memiliki jadwal pompa, profil angin dan satu parameter penyimpanan. Buktikan volume tangki, durasi lampu padam, SOC akhir, serta perilaku pada interval proteksi. Target **600 L** dan **0 menit lampu padam** dinilai terpisah.
- [x] **4.4** Studi mikrohidro memiliki kontrol bukaan, tinggi jatuh, efisiensi, dan profil. Kasus **bukaan tetap Sedang** memberi debit minimum **11 L/s**, **300 menit** di bawah ambang, serta ENS **1,3735 kWh**. Kasus **Sedang → Rendah → Tinggi → Sedang** mencapai minimum **20 L/s**, **0 menit** di bawah ambang, dan ENS **0 kWh**. Verifikasi pratinjau pergantian fase dan jelaskan lokasi pengukuran target **18 L/s**.
- [x] **4.5** Setiap studi menautkan metode, asal fixture, asumsi, rentang parameter, pembanding, kriteria dan tabel waktu. Tinjau narasi terhadap keluaran model dan pastikan istilah teknis konsisten. Simpan bukti run dalam format yang sama dengan studi EV.
- [x] **4.6** Verifikasi misi lama, pintasan tutorial, kontrol dan hasil pada rute asal. Misi berjalan dengan profil asli dan studi parametrik berjalan pada sesi terpisah.

## Fase 5 · Studi gangguan dan sensitivitas

- [x] **5.1** Gangguan satu aset pada Arunika memutus bagian jaringan yang sesuai topologi. Tunjukkan waktu gangguan, beban terdampak, profil layanan, ENS, dan pemulihan. Uji hubungan `energi diminta = energi terlayani + ENS` untuk interval dinilai. Daftar aset dan periode pengujian membatasi klaim N−1.
- [x] **5.2** Studi padam PV–baterai menghentikan impor jaringan selama padam dan memodelkan kelayakan sumber untuk memasok beban kritis. Buktikan batas SOC, kW, serta kWh. Bandingkan durasi layanan dan ENS untuk dua konfigurasi dengan beban dan jadwal padam yang sama.
- [x] **5.3** Sensitivitas memakai perubahan masukan yang eksplisit. Bandingkan acuan dan variasi dengan kondisi awal serta horizon yang sama. Laporkan interval, aset, dan metrik pertama yang melewati batas atau bukti bahwa semua kasus terpilih memenuhi batas.
- [x] **5.4** Ketiga studi terbuka dari katalog, menautkan metodologi, bisa dipakai dengan keyboard, dan menyertakan metadata skenario, status, serta bukti yang dapat diulang.

## Fase 6 · QA terintegrasi dan serah terima

- [x] **6.1** Jalankan `npm test`, `npm run build`, dan `npm run qa`. Jalankan `npm run test:browser`, smoke dengan `SMARTGRID_SMOKE_URL` pada build yang sama, dan `npm run test:analytics` bila pelacakan dibangun atau diubah. Gunakan `SMARTGRID_QA_PLAYWRIGHT` jika runtime QA berada di luar dependensi repo. Rekam perintah, exit status, cakupan, dan jumlah tes.
- [x] **6.2** Uji alur produksi pada build lokal dari beranda sampai studi EV, Arunika, tiga studi energi, tiga studi lanjutan, metodologi, dan belajar. Uji rute lama, tautan langsung, sitemap, canonical, judul, dan hasil 404 untuk URL yang tidak ada. Pastikan katalog hanya menautkan halaman yang sudah tersedia.
- [x] **6.3** Muat fixture progres lama dan buka kembali checkpoint mikrogrid. Verifikasi reset studi, perpindahan kasus, kegagalan penyimpanan, serta konkurensi tab jika penyimpanan studi memakai mekanisme itu. Uji reimpor JSON dalam profil bersih dan periksa angka CSV dari studi yang sama.
- [x] **6.4** Uji desktop 1360 × 900, tablet 768 × 1024, potret 390 × 844, dan lebar 360 px. Uji fokus keyboard, label kontrol, urutan baca, status yang punya teks, serta zoom 200%. Tabel dan formulir menyediakan jalur operasional ketika WebGL dimatikan atau gagal. Periksa mode reduced motion dan tangkapan layar akhir.
- [x] **6.5** Periksa permintaan aset awal dan ukuran transfer beranda sebelum/sesudah pada kondisi uji yang sama. Verifikasi konten utama bisa tampil tanpa unduhan 3D. Selidiki kenaikan material, layout shift, atau kalkulasi yang membekukan tombol. Laporkan metode dan batas pengukuran.
- [x] **6.6** Periksa halaman privasi dan data yang tersimpan atau dikirim. Jika event studi dipakai, uji pembukaan studi, perbandingan selesai, dan ekspor dalam kondisi analitik aktif serta diblokir. Verifikasi payload hanya berisi kategori penggunaan yang diizinkan. Nilai model, muatan impor, dan konfigurasi proyek tetap berada dalam alur lokal.
- [x] **6.7** Cocokkan halaman metode, teks hasil, dan berkas ekspor dengan status bukti aktual. Lampirkan contoh yang dapat diulang, catatan pilihan teknis, tangkapan layar desktop/HP, dan daftar perintah. Tutup fase 0–6 hanya jika semua kriteria wajib terbukti.

## Fase 7 · Rilis produksi jika tercakup dalam Goal

- [x] **7.1** Gunakan jalur rilis repo untuk memasukkan perubahan ke commit `main` yang berwenang diterbitkan. Rekam deployment sehat dan commit sebelumnya untuk pemulihan. Jika aturan cabang atau akses platform memblokir langkah yang wajib, catat pesan spesifik dan pertahankan kandidat lokal yang terverifikasi.
- [x] **7.2** Build commit target dengan `SMARTGRID_RELEASE_SHA` berisi hash lengkap. Uji artefak `dist/` yang akan diunggah, simpan manifest/checksum artefak, dan deploy artefak yang sama ke proyek `smartgridtwin-com` yang dijelaskan di README.
- [x] **7.3** Verifikasi `/release.json` di domain publik mencocokkan commit dan versi Common Engine. Uji beranda, studi EV, Arunika, katalog, metode, belajar, kampanye, dan rute lab. Jalankan acuan serta alternatif, verifikasi hasil ringkas, unduhan, tautan utama, dan aset pada desktop serta potret.
- [x] **7.4** Bila rute kritis rusak, hash rilis keliru, atau acuan numerik publik menyimpang, diagnosis dan gunakan prosedur pemulihan repo untuk kembali ke artefak terakhir yang terverifikasi sesuai akses yang tersedia. Uji domain lagi. Rilis kandidat selesai setelah versi target sehat dan seluruh smoke test publik lulus. Rilis akhir lulus setelah memperbaiki startup kontrol. Deployment stabil sebelumnya `a19957f6-bb11-4f4c-a9c4-81a8ff8b032b` tersedia sebagai titik pemulihan bila diperlukan.
- [x] **7.5** Catat domain, commit, identitas deployment, waktu verifikasi, hasil smoke test, dan kondisi rilis terakhir. Sampaikan bukti tersebut dalam serah terima Goal.
