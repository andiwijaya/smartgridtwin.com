# Checklist penerimaan P0 dan P1 Arunika

Gunakan bersama [rencana implementasi](ARUNIKA_WORKSPACE_IMPLEMENTATION_PLAN.md). Semua fase, termasuk deploy dan smoke produksi, merupakan kriteria selesai Goal. Centang item setelah ada bukti. Untuk setiap kegagalan, catat kondisi dan input, perbaiki penyebabnya, lalu ulangi tes terdampak. Simpan bukti build dan produksi secara terpisah, misalnya di `qa/arunika-workspace/`. Catat SHA, versi mesin, ID basis, revisi model, dan nama fixture bila relevan.

**Bukti kandidat.** Baseline publik `4f0ed99` dan dua ekspor studi lama tersedia di `qa/arunika-workspace/baseline/`. Bukti lulus lokal mencakup 30 tes otomatis, empat snapshot OpenDSS, migrasi ekspor lama, serta regresi editor, CSV profil, model pengguna, tiga mode studi, penyimpanan dan konflik dua tab. Laporan Chromium dan contoh ekspor tersedia di `qa/arunika-workspace/local/`. Regresi kampanye dan checkpoint tersimpan di `qa/arunika-workspace/legacy-local/`.

**Bukti produksi 11 Desember 2026.** Commit aplikasi `d005cc4ca040d8d5a94a396a90d8b9fd999d4444` terverifikasi di [manifest publik](https://smartgridtwin.com/release.json) dan deployment `7b58eb6b-46a9-4d2a-9ed9-aee85ea93f3d`. Artefak memuat 110 berkas ber-checksum dan 26 rute sitemap. Sembilan berkas representatif dari domain cocok byte per byte dengan arsip kandidat. Smoke produksi mencakup P0, tiga mode proyek, penyimpanan dan impor proyek, delapan studi bawaan, serta kampanye dan checkpoint mikrogrid. Bukti tersimpan di `qa/arunika-workspace/production/` dan manifest kandidat di `qa/arunika-workspace/candidate/`.

| Bukti | Artefak yang dapat diperiksa |
| --- | --- |
| Baseline dan P0 | Reproduksi masalah awal, ekspor v1, tabel dan screenshot hasil 14→4, serta laporan tes perbandingan |
| Workspace P1 | Fixture sintetis dan CSV, file proyek utuh, bukti buka ulang, dan rekaman revisi yang dipakai tiga mode |
| Numerik | Kasus analitis, hasil OpenDSS yang dipakai, toleransi, hasil aktual, dan perintah reproduksi |
| Kandidat | Build `dist`, manifest checksum, log tes unit/browser/analitik, dan screenshot desktop serta HP |
| Produksi | SHA publik, laporan smoke, ID deployment, waktu WIB, dan identitas rilis sehat untuk pemulihan |

## Fase 0 · Baseline

- [x] **0.1** Catat `main` dan `HEAD` aktual, status working tree, SHA pada `/release.json` dan ID deployment sehat yang berlaku. Verifikasi proyek Cloudflare `smartgridtwin-com` dan jalur deploy/pemulihan repo. Pertahankan perubahan workspace yang sudah ada.
- [x] **0.2** Reproduksi studi lama memakai 14 MW dengan cap 4 MW. Catat F1 dan ENS. Turunkan permintaan ke 4 MW dan simpan bukti judul serta hasil yang ditampilkan. Ambil ekspor JSON dan CSV pada kedua kondisi sebagai fixture migrasi.
- [x] **0.3** Jalankan baseline `npm test`, `npm run build`, dan alur preview relevan. Catat dependensi yang benar-benar digunakan dan tes yang sudah bermasalah sebelum perubahan.
- [x] **0.4** Rekam rute lama yang harus diuji kembali, termasuk `/workspace/`, `/studi/sambungan-arunika/`, studi gangguan/sensitivitas, studi EV, kampanye, dan mikrogrid. Simpan minimal satu bukti konfigurasi studi lama dan kondisi simpan lama yang relevan.

## Fase 1 · P0 Basis setara dan keputusan sambungan

- [x] **1.1** Tetapkan representasi basis kanonik yang berisi ID beban, kebutuhan P/Q per interval, horizon/waktu, kriteria, dan asal profil. Uji hash tetap sama untuk input yang identik setelah normalisasi dan berubah saat P, Q, ID beban, horizon, atau kriteria benar-benar berubah.
- [x] **1.2** Uji perubahan desain seperti cap atau rating mengubah identitas skenario/revisi yang tepat, dengan basis bisnis dan kebutuhan tetap sama. Uji perubahan permintaan lewat form, state lama, dan impor secara eksplisit membuat basis/skenario baru atau ditolak dengan alasan. Mesin melindungi perbandingan walaupun UI dilewati.
- [x] **1.3** Pada basis 14 MW, teks halaman menunjukkan kebutuhan tetap, jam permintaan, dan langkah waktu. Pengguna dapat mengubah batas layanan secara terpisah. Perubahan permintaan membuka alur **Buat skenario kebutuhan baru** yang memperlihatkan basis dan acuan baru sebelum hasilnya ditampilkan.
- [x] **1.4** Sambungan langsung **14 MW / cap 14 MW / F1 eksisting** memberi F1 sekitar **139,88%**, ENS pabrik **0 MWh** pada asumsi run, dan keputusan **Melanggar**. Ringkasan mengaitkan keputusan dengan rating F1 dan waktu pelanggaran.
- [x] **1.5** Sambungan **14 MW / cap 4 MW / F1 eksisting** memberi F1 sekitar **96,98%**, permintaan **168 MWh**, layanan **48 MWh**, ENS **120 MWh**, dan keputusan **Melanggar** karena kebutuhan tidak terpenuhi. Pastikan ringkasan menampilkan perbedaan antara status feeder dan status layanan.
- [x] **1.6** Permintaan **4 MW / cap 4 MW** berjalan dengan basis 4 MW, judul atau label yang sesuai, dan ENS **0 MWh** terhadap kebutuhan itu. Dua desain bisa dibandingkan dengan acuan baru 4 MW. Jika disandingkan dengan basis 14 MW di UI atau ekspor, hasil menyebut **Tidak setara** dan tidak menghasilkan rekomendasi atau status lolos untuk kontrak 14 MW.
- [x] **1.7** Sambungan **14 MW / cap 14 MW / F1 diperkuat** memberi F1 sekitar **90,48%**, ENS pabrik **0 MWh**, dan keputusan **Memenuhi** pada kriteria contoh. Cocokkan aset, jam, angka, dan verdict pada ringkasan, diagram, CSV dan JSON.
- [x] **1.8** Uji nilai tepat di ambang, pelanggaran kecil sebelum pembulatan, data interval yang hilang, dan solver gagal. Run lengkap dengan satu pelanggaran wajib ditandai **Melanggar**. Run yang belum dapat dinilai menampilkan alasan dan cakupan. Hasil revisi lama tetap bisa dibaca dengan labelnya dan tidak dipakai untuk input yang baru diedit.
- [x] **1.9** Buka ekspor lama yang sah dan hitung ulang dari input migrasi. Coba ekspor lama dengan penurunan permintaan dan pastikan ia menjadi basis berbeda. Uji checksum yang tidak cocok, berkas cacat, skema tidak didukung, dan hasil yang disunting manual. Berkas yang gagal tidak mengganti data aktif atau menyatakan lulus.
- [x] **1.10** Jalankan tes regresi browser terhadap kasus uji utama sebelum beralih ke P1. Pertahankan halaman studi lama yang dapat dibuka langsung dan metode publik yang menjelaskan perubahan basis serta status keputusan.

## Fase 2 · P1 Model proyek, data, dan penyimpanan

- [x] **2.1** Dari `/workspace/`, duplikasi Arunika menjadi proyek bernama. Template asli tetap bisa dibuka dari rute studi dan tidak berubah ketika salinan diedit. Tautan langsung workspace baru tersedia di build dan navigasi.
- [x] **2.2** Dengan UI, tambahkan bus dan feeder radial, tempatkan beban pada bus, dan ubah rating atau impedansi. Diagram dan tabel memakai ID yang sama dan pemilihan menemukan aset yang tepat. Jika pengguna menghapus aset, tampilkan efek atas referensi beban, profil, serta kejadian yang terkait sebelum menyimpan.
- [x] **2.3** Uji ID ganda, ujung cabang tidak dikenal, dua sumber, loop, bus yang tidak tersambung pada jaringan dasar, rating yang tidak sah, dan basis tegangan yang tidak didukung. Tampilkan penyebab yang bisa ditindaklanjuti. Model valid yang memutus cabang via studi gangguan memenuhi alur pengujian yang berbeda.
- [x] **2.4** Editor dan ringkasan menyatakan satuan kV line-to-line, kW, kvar, basis MVA, impedansi seri, dan rating. Verifikasi konversi ke mesin, penjumlahan dua beban pada bus yang sama, serta penilaian ENS per ID. Uji pemindahan beban dengan ID tetap dan penanganan ID wajib yang dihapus. Tampilkan trafo ekuivalen sebagai asumsi model satu basis.
- [x] **2.5** Impor CSV `timestamp,load_id,p_kw,q_kvar` yang valid pada 96 interval. Lihat pratinjau setiap profil dan pemetaan ID sebelum menerapkan. Setelah diterapkan, puncak, waktu, P/Q, dan asal profil cocok dengan data. Identitas basis berubah sesuai isi data yang berlaku.
- [x] **2.6** Tolak CSV dengan timestamp tanpa offset, duplicate ID dan timestamp, interval hilang atau tambahan, nilai tidak valid, dan beban tak dikenal. Tampilkan baris atau alasan kegagalan yang dapat diperbaiki. Pembatalan atau kegagalan impor mempertahankan draf sebelumnya.
- [x] **2.7** Simpan draf menjadi revisi baru, buka lagi dari daftar proyek setelah reload, dan kembalikan revisi lama. Pastikan ID aset tetap, konten revisi lama utuh, dan acuan atau alternatif dapat menunjuk revisi berbeda dengan basis yang sama.
- [x] **2.8** Verifikasi kondisi dua tab mengedit proyek, kegagalan penulisan penyimpanan, dan ekspor dari sesi yang masih menyimpan data. Konflik dilaporkan atau disimpan sebagai revisi baru, dengan data lama dan hasil tetap dapat dibuka.
- [x] **2.9** Ekspor proyek utuh berisi versi skema, profil, basis, revisi, skenario, dan referensi bukti. Buka di profil browser bersih, jalankan kembali, dan cocokkan input, output serta status. Coba impor ID proyek yang sama dengan isi berbeda serta arsip rusak. Penanganan konflik dan pembatalan tidak menimpa proyek sebelumnya.
- [x] **2.10** Verifikasi ID dan nama yang dibuat pengguna dirender dengan aman di UI serta ekspor. Periksa permintaan jaringan selama edit, impor, simpan, run, dan ekspor. Profil, nama proyek serta aset, isi file, dan hasil perhitungan tetap lokal.

## Fase 3 · P1 Studi yang memakai revisi proyek yang sama

- [x] **3.1** Dari proyek hasil duplikasi, jalankan studi normal dan sambungan. Dua desain memakai basis yang sama. Buktikan tegangan, loading, rugi, daya terlayani, dan ENS di UI, diagram, dan ekspor. Klik pembatas untuk membuka aset dan interval yang sesuai.
- [x] **3.2** Jalankan gangguan F1 pukul 17.00–19.00 pada fixture Arunika. Tunjukkan aset, bus terisolasi, durasi **120 menit**, ENS kota **40 MWh**, dan ENS pabrik **28 MWh** pada fixture asal. Jalankan satu contoh gangguan berbeda pada model pengguna dan telusuri aset yang benar dari revisi proyek.
- [x] **3.3** Jalankan sensitivitas dengan perubahan kebutuhan yang tercatat sebagai basis anak. Tampilkan perubahan diminta, pembatas yang muncul, dan nilai aktualnya. Bandingkan dua desain di dalam variasi yang sama dan tolak rekomendasi desain lintas basis.
- [x] **3.4** Ubah satu parameter jaringan dalam revisi baru, pilih revisi tersebut di tiga mode, dan buktikan ketiganya menggunakan sumber model dan besaran yang sama. Run lama menampilkan identitas revisi saat dihitung. Membuka bukti lama dapat memilih ulang model dan profil yang tepat.
- [x] **3.5** Jalankan fixture analitis dan empat snapshot OpenDSS yang sudah ada. Sertakan satu fixture proyek pengguna sintetis yang berbeda dari Arunika dan hasil acuan yang bisa ditelusuri. Uji konservasi layanan dan ENS per interval serta toleransi tiap metrik yang diperiksa.
- [x] **3.6** Metodologi dan contoh proyek menjelaskan asal data, batas cakupan radial seimbang dan trafo ekuivalen, deteksi data hilang, serta perbedaan verifikasi numerik dan kalibrasi lapangan. Dokumentasikan bahwa studi gangguan memakai aset dan horizon yang dipilih.

## Fase 4 · QA dan artefak kandidat

- [x] **4.1** Jalankan `npm test` dan `npm run build` dari kandidat. Sajikan dengan `npm run qa`, jalankan `npm run test:engineering` dan `npm run test:browser`, serta `npm run test:analytics` bila terdampak. Rekam jumlah tes, hasil, perintah, versi runtime, dan batas uji yang relevan.
- [x] **4.2** Dalam Chromium, uji alur utama sejak beranda pada desktop, HP 390 dan 360 px, serta navigasi keyboard. Periksa ukuran tabel/grafik, pembeda status dalam teks, kontrol input, dan akses ke bukti tanpa WebGL. Ambil screenshot keadaan awal, hasil 14/4, dan proyek yang dibuka ulang.
- [x] **4.3** Uji pemuatan JS yang diperlambat pada tombol run, impor, penyimpanan, dan preferensi yang berubah. Tunggu URL tujuan untuk navigasi yang menggunakan fallback analitik. Cek konsol dan permintaan gagal pada alur penting.
- [x] **4.4** Uji kompatibilitas rute studi lama, example JSON v1, kampanye dan mikrogrid. Periksa canonical, sitemap, dan aset build. Pastikan HTML publik dan halaman metodologi menyebut cakupan yang sama dengan hasil solver.
- [x] **4.5** Siapkan artefak rilis dari commit target dengan `SMARTGRID_RELEASE_SHA` penuh. Catat SHA, versi solver, checksum, dan bukti QA dari build yang sama. Manifest harus mendeteksi jika hasil build yang diuji berbeda dari yang akan diunggah.

## Fase 5 · Deploy produksi dan bukti selesai

- [x] **5.1** Masukkan kandidat ke commit `main` melalui jalur repo yang berlaku. Verifikasi commit target dan deployment sehat sebelumnya. Simpan identitas rilis yang akan dipakai bila pemulihan diperlukan.
- [x] **5.2** Unggah artefak `dist/` teruji ke `smartgridtwin-com` pada branch produksi `main` dengan identitas commit yang tepat. Pantau sampai Cloudflare menyatakan rilis berhasil. Rekam ID deployment.
- [x] **5.3** Baca `/release.json` di `smartgridtwin.com` dan cocokkan SHA serta versi build. Pastikan rute studi lama, workspace baru, metodologi dan aset menyajikan versi kandidat. Jika perlu, bedakan modifikasi HTML oleh hosting dari perubahan aset aplikasi.
- [x] **5.4** Di domain publik, jalankan studi 14 MW dengan cap 4 MW, kasus permintaan baru 4 MW, dan alternatif penguatan. Bukti produksi menunjukkan **120 MWh** untuk cap 4 MW pada basis 14 MW, **Tidak setara** untuk perbandingan desain lintas basis, serta angka F1 yang cocok dengan fixture.
- [x] **5.5** Di domain publik dengan profil QA tersendiri, buat proyek, ubah satu aset, impor CSV sintetis, simpan dan reload, lalu ekspor serta buka ulang proyek. Periksa satu run normal, satu gangguan, dan satu sensitivitas memakai revisi yang benar. Jalankan smoke rute lama yang relevan.
- [x] **5.6** Rilis akhir lulus smoke publik dan tidak memerlukan pemulihan. Deployment sehat sebelumnya tercatat sebagai `83edaf8d-ccf9-478f-a3df-ff321d97adff`.
- [x] **5.7** SHA produksi, ID deployment, waktu WIB, log tes, contoh proyek dan bukti, screenshot, manifest, serta batas model dicatat dalam serah terima. Domain melayani rilis target.
