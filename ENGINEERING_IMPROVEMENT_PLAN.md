# Rencana peningkatan engineering SmartGridTwin

**Tujuan.** Jadikan SmartGridTwin tempat untuk membandingkan keputusan perencanaan mikrogrid dan jaringan distribusi di browser. Pengguna harus dapat membuka kasus dari beranda, memeriksa asumsi dan batas teknisnya, menjalankan alternatif, lalu menyerahkan bukti yang dapat diulang oleh orang lain. Pengguna utama yang diasumsikan adalah engineer perencana, tim fasilitas, dan pengajar atau mahasiswa teknik. Misi, panduan komponen, dan diorama menjadi jalur belajar menuju studi.

Gunakan [checklist implementasi](ENGINEERING_IMPROVEMENT_CHECKLIST.md) sebagai daftar kerja dan penerimaan. Audit 11 Desember 2026 memeriksa produksi pada `c48f60f` dan memperoleh 20 tes unit lulus. Ambil baseline baru saat Goal dimulai dari `HEAD` yang berlaku. Repo mencatat prosedur build dan produksi di [README](README.md).

## Mandat Goal dan urutan eksekusi

Jalankan fase 0–6 berurutan. Teruskan pekerjaan independen bila suatu fase menunggu dependensi eksternal. Hasil fase 1 sudah harus berguna dan teruji sebelum menambah solver jaringan. Fase 7 berlaku ketika instruksi Goal menyertakan publikasi produksi.

- Selesaikan pilihan teknis rutin, perbaiki regresi, ulangi verifikasi, dan selesaikan dokumentasi secara mandiri. Catat keputusan yang memengaruhi hasil studi atau cara pengguna mengulangnya. Untuk kendala, gunakan alternatif setara yang tersedia dalam lingkup Goal dan ulangi hanya langkah yang terdampak.
- Periksa aturan repo, status checkout, dan perubahan pengguna sebelum menyunting. Gunakan branch kerja sesuai aturan workspace jika tersedia. Pertahankan kompatibilitas rute, progres kampanye, dan checkpoint mikrogrid melalui entry point normal. Uji dengan penyimpanan browser dari model lama serta profil baru.
- Bertindak sampai semua kriteria wajib punya bukti. Kegagalan tes, validasi, atau smoke test menjadi pekerjaan perbaikan. Jika akses platform, aturan cabang, atau layanan eksternal benar-benar menghalangi langkah, selesaikan bagian yang independen dan laporkan penghalang spesifik beserta hasil terakhir. Langkah wajib yang belum terverifikasi tetap terbuka.
- Lingkup rilis ini adalah simulasi studi perencanaan dengan kasus sintetis dan dokumentasi terbuka. Model tiga fase tak seimbang, studi hubungan singkat, koordinasi proteksi, transien, SCADA langsung, dan kalibrasi data lapangan adalah pekerjaan lanjutan dengan kriteria tersendiri. Status validasi pada produk mengikuti bukti yang tersedia.

| Fase | Hasil yang bisa diperiksa | Prasyarat |
| --- | --- | --- |
| 0. Baseline | Catatan rute, build, QA, data simpan, aset, dan rilis pembanding | Checkout aktif |
| 1. Studi EV | Beranda engineering, studi EV yang bisa diulang, ekspor, metode awal | 0 |
| 2. Arunika | Workspace distribusi radial dengan tiga alternatif sambungan | 1 |
| 3. Validasi numerik | Kasus analitis dan perbandingan independen yang dapat dijalankan ulang | 2 beserta bukti mesin fase 1 |
| 4. Belajar dan lab | Jalur belajar terhubung dan studi parametrik surya, angin, serta mikrohidro | Kontrak studi fase 1 |
| 5. Ketahanan | Simulasi kehilangan aset, padam mikrogrid, dan sensitivitas | 3 |
| 6. QA dan serah terima | Build kandidat dan bukti untuk seluruh kriteria wajib | 1–5 |
| 7. Rilis produksi | Artefak dari commit `main`, smoke test publik, dan jalur pemulihan | 6 dan lingkup publikasi pada instruksi Goal |

## Fase 0 dan 1 · Baseline dan studi EV

Inventarisasi rute publik, build, skrip tes, versi mesin, data simpan, dan tampilan saat ini. Rekam cara reproduksi baseline dan masalah yang sudah ada. Gunakan kembali model `play/microgrid.mjs`, penyimpanan `play/session.mjs`, serta alat build dan QA repo. Nama rute di bawah adalah pilihan awal dan dapat diselaraskan dengan pola repo selama tautan stabil dan kriteria penerimaan tetap terpenuhi.

| Permukaan | Perilaku |
| --- | --- |
| `/` | Beranda menyajikan pertanyaan engineering, satu hasil acuan yang berasal dari fixture studi, tombol **Buka studi EV**, dan jalur ke **Studi**, **Workspace**, **Metodologi**, dan **Belajar**. Sediakan pintu masuk yang terlihat ke kampanye serta misi. |
| `/studi/` dan `/studi/ev-baterai/` | Katalog dan tautan langsung ke studi EV. Pengunjung dapat menjalankan acuan, mengubah jadwal EV dan mode baterai, membandingkan dua run, dan mengekspor bukti. Tautan **Workspace** boleh memakai permukaan studi yang sudah berjalan pada fase 1, lalu diarahkan ke workspace umum saat fase 2 tersedia. |
| `/metodologi/` | Per model, tampilkan persamaan atau aturan pengambilan keputusan, satuan, kondisi awal, resolusi waktu, asal data, skenario yang didukung, batas model, dan status verifikasi. Pasang tautan dari studi dan hasilnya. |
| `/belajar/` | Hubungkan artikel dasar, panduan komponen, tutorial, kampanye, tiga misi, dan studi lanjut. Pertahankan akses melalui URL dan jangkar lama. |

### Fixture dan kriteria EV

Jalankan hari sintetis yang sama selama 96 interval masing-masing 15 menit. Untuk kartu contoh dan uji regresi gunakan dua run dengan baterai **siaga**, kondisi awal **2,00 kWh**, dan target EV **12,00 kWh**. Simpan konsistensi kondisi awal, profil, rating, horizon, dan batas di antara kedua run.

| Run | Jadwal EV | Puncak impor | Energi impor | Energi EV | Baterai awal → akhir |
| --- | --- | ---: | ---: | ---: | ---: |
| Acuan | 18.00–22.00 | 11,60 kW | 40,04 kWh | 12,00 kWh | 2,00 → 2,00 kWh |
| Alternatif | 11.00–15.00 | 4,40 kW | 31,29 kWh | 12,00 kWh | 2,00 → 2,00 kWh |

Gunakan ambang studi contoh puncak impor **≤5,00 kW** dan energi EV **≥12,00 kWh**. Jelaskan bahwa puncak adalah maksimum daya rata-rata per interval, dan tampilkan jam puncak dengan aturan yang konsisten jika beberapa interval bernilai sama. Saat mode baterai menghasilkan kondisi akhir berbeda, tampilkan selisih energi tersimpan di samping perbandingan impor. Untuk interpretasi penghematan, pakai kondisi akhir setara atau jelaskan pengaruh pengisian kembali. Verifikasi angka pada nilai model sebelum pembulatan tampilan. Pakai keluaran fixture yang sama untuk cuplikan beranda dan regresi hasil.

### Alur dan bukti yang dipakai lintas studi

Alur utama adalah **Buka kasus → periksa input → jalankan acuan → ubah opsi → jalankan alternatif → periksa kriteria → simpan bukti**. Tampilkan input dan asumsi yang memengaruhi keputusan, unit pada seluruh nilai, asal profil, dan tautan metode. Grafik punya tabel data yang setara. Pada layar sempit, letakkan hasil dan tindakan utama sebelum visual 3D. Sediakan kondisi kosong, input keliru, simulasi berjalan, hasil kedaluwarsa setelah perubahan input, dan gagal menghitung. Masukan baru menghasilkan revisi studi baru. Bukti lama tetap dapat dibaca dengan revisi dan statusnya sendiri.

| Rekaman | Isi minimum |
| --- | --- |
| Kasus | ID stabil, revisi skema, versi model, definisi input dan satuan, profil dan asal data, identitas atau checksum input acuan, zona waktu/jam simulasi, horizon, langkah, dan kondisi awal. Simpan seed jika model memakainya. |
| Run | Rujukan revisi kasus, konfigurasi lengkap yang dipakai, status komputasi, nilai dan waktu/aset pembatas, deret waktu, ambang dan status tiap kriteria, serta temuan yang memengaruhi interpretasi. Timestamp eksekusi bersifat metadata. |
| JSON | Konfigurasi yang bisa dibuka kembali dengan versi skema, hasil ringkas dan kriteria, serta identitas profil atau profil lengkap yang diperlukan agar studi bisa diulang dari sesi browser baru. Validasi impor sebelum mengganti proyek aktif. |
| CSV | Satu baris per interval dan aset bila relevan, dengan waktu yang konsisten, kolom bernama dan bersatuan, identitas run, serta representasi nilai hilang yang terdokumentasi. Gunakan angka kanonik untuk pertukaran data dan format Indonesia di layar. |

Status kriteria menggunakan **Memenuhi**, **Melanggar**, atau **Belum dapat dinilai**. Ketiadaan model, interval, atau hasil yang valid menghasilkan status terakhir. Status komputasi terpisah dari penerimaan teknis. Perbandingan identik harus menghasilkan nilai dan status yang sama pada input serta versi mesin yang sama, di luar metadata waktu eksekusi.

## Fase 2 · Workspace sambungan Pabrik Arunika

Gunakan kasus sintetis tetap **Pabrik Pangan Raya, 14 MW**. Tautan langsung membuka revisi studi yang sama dalam profil baru maupun profil dengan kampanye aktif. Sediakan diagram satu garis, inspeksi aset, editor parameter terbatas, pemilih alternatif, garis waktu, daftar pelanggaran, dan ekspor. Diagram, tabel, serta visualisasi membaca keluaran model yang sama. Pengguna harus dapat memilih pelanggaran untuk melihat aset, interval, nilai aktual, ambang, dan selisihnya.

- Mulai dengan topologi radial seimbang yang berisi sumber, trafo, feeder, bus kota, dan bus pabrik. Simpan tegangan basis, rating aset, impedansi saluran, faktor daya atau P/Q, status sambungan, serta profil. Bisa dimulai dari kotak kasus **20 kV sintetis** dengan feeder bersama yang membatasi sambungan. Finalkan parameter setelah uji referensi dan publikasikan fixture. Dokumentasikan konvensi tanda, batas solver, dan cara menghitung rugi daya serta rugi energi. Bedakan kapasitas aktif MW, daya semu MVA, dan energi MWh.
- Jalankan horizon awal 24 jam dengan interval 15 menit dan sinkronkan input antaralternatif kecuali perubahan yang sedang diuji. Tampilkan minimum dan maksimum tegangan bus, loading feeder/trafo maksimum, rugi daya dan energi, impor sumber, serta beban yang terlayani ketika model menyediakan penghitungan itu. Setiap metrik ekstrem menyebut aset dan jam.
- Gunakan batas awal studi sintetis **0,95–1,05 p.u.**, **≤100% rating kontinu** aset, dan layanan beban eksisting yang utuh. Tambahkan kriteria kapasitas kontrak pabrik **14 MW saat diminta**. Simpan ambang di fixture dan beri asal masing-masing. Uji nilai yang tepat di ambang pada presisi mesin. Gunakan aturan eksplisit untuk durasi dan energi beban tidak terlayani (ENS) ketika ada pembatasan atau isolasi yang dimodelkan.
- Pisahkan profil permintaan dari setpoint layanan. Melewati rating pada hasil load flow memicu pelanggaran batas. Jika kasus menerapkan pembatasan atau pemutusan, simulasikan aturan layanan yang dipilih sebelum melaporkan ENS. Interval dengan kegagalan konvergensi, topologi tidak didukung, atau data tidak lengkap tidak boleh menghasilkan klaim lolos atau nilai ENS pengganti.

Titik awal fixture Arunika adalah trafo `T1` **40 MVA**, feeder bersama `F1` **26 MVA ekuivalen pada tegangan nominal**, beban kota **16–20 MW** dengan faktor daya **0,98**, dan pabrik **14 MW** dengan faktor daya **0,95** pada jam **09.00–21.00** simulasi. Coba batas daya pabrik **4 MW** atau penguatan `F1` ke **40 MVA ekuivalen**, dengan impedansi teknis yang didokumentasikan untuk masing-masing opsi. Parameter ini adalah usulan masukan sintetis. Kunci nilai rilis dan angka beranda setelah fixture benar-benar menunjukkan hasil penerimaan di bawah melalui perhitungan dan tes.

| Alternatif | Hasil penerimaan kasus yang harus dirancang dan dibuktikan |
| --- | --- |
| Sambungan 14 MW langsung | Permintaan penuh memperlihatkan satu kendala yang dapat ditelusuri, misalnya loading feeder bersama di atas batas. Nilai muncul dari solver dan ditampilkan bersama batasnya. |
| Sambungan dengan batas daya | Loading dan tegangan memenuhi batas pada fixture. Kriteria pemenuhan penuh 14 MW memperlihatkan batas penawaran dan energi yang belum terlayani pada jam permintaan, jika dihitung. |
| Penguatan feeder atau trafo | Perubahan rating atau impedansi aset tercatat. Kasus memenuhi batas listrik dan kebutuhan kontrak pada profil pembanding. Bila studi lain masih melanggar, tampilkan semua kriteria yang masih gagal. |

Prioritaskan mesin yang bisa dibandingkan dengan acuan independen dan berjalan dalam arsitektur situs statis. Jaga pemisahan fungsi perhitungan dari rendering. Gunakan Worker bila beban komputasi mengganggu respons antarmuka. Pertahankan operasi versi lama dari `/play/` dan `/microgrid/` ketika workspace baru dipakai.

## Fase 3 · Verifikasi dan metodologi

- **Uji perangkat lunak.** Buktikan konversi satuan, aturan interval, batas input, ambang inklusif, determinisme, penanganan kasus gagal, migrasi penyimpanan, dan integritas ekspor/impor. Tambahkan uji konservasi energi atau debit pada model yang relevan. Uji bahwa diagram, tabel, dan ekspor melaporkan revisi serta keadaan yang sama.
- **Acuan analitis.** Sediakan kasus tanpa beban, kasus radial kecil dengan acuan independen, dan kasus isolasi atau input yang ditolak. Simpan input, nilai rujukan, dasar persamaan, toleransi awal, dan perintah uji. Bedakan batas residual solver dari toleransi terhadap nilai rujukan.
- **Perbandingan OpenDSS.** Gunakan kasus radial seimbang dengan model beban, slack, impedansi, basis, dan kontrol yang dipadankan. Bandingkan tegangan bus, aliran daya, dan rugi daya. Simpan versi acuan, berkas kasus, keluaran referensi, skrip reproduksi, dan alasan toleransi per metrik. Kunci toleransi sebelum memakai hasilnya sebagai dasar penerimaan. Jika instalasi acuan tidak bisa dijalankan pada lingkungan eksekusi, gunakan keluaran independen yang dapat dilacak bila tersedia dan tandai apa yang berhasil direproduksi. Status benchmark tetap terbuka bila acuan independen belum dapat dibuktikan. [Dokumentasi power flow OpenDSS](https://opendss.epri.com/PowerFlow.html) · [Contoh dan kasus uji EPRI](https://opendss.epri.com/ExamplesDocsandTestCases.html)
- **Bukti publik.** Nyatakan status per kemampuan dan versi: uji logika, verifikasi numerik, dan validasi pengukuran. Lengkapi register dengan metode, tanggal, versi, kasus, kriteria, dan hasil. Kasus IEEE 13-node menjadi acuan untuk pekerjaan tiga fase tak seimbang setelah kemampuan itu tersedia. [Referensi feeder IEEE PES](https://cmte.ieee.org/pes-testfeeders/wp-content/uploads/sites/167/2017/08/testfeeders.pdf)

## Fase 4 · Jalur belajar dan studi energi parametrik

Setiap topik punya tujuan belajar, langkah acuan, satu perubahan yang dapat diisolasi, kriteria, dan pertanyaan interpretasi. Hubungkan artikel `kW vs kWh` dan panduan komponen ke kasus terkait. Sediakan naskah Bahasa Indonesia untuk jalur utama dan pertahankan tautan artikel lama. Sediakan mode studi dengan profil tetap dan parameter awal yang terlihat, sementara mode misi meneruskan alur tutorial dan progres yang sesuai dengan rute lama.

| Topik | Kontrol studi minimum | Bukti dan kriteria awal |
| --- | --- | --- |
| Surya dan baterai | Ukuran PV, kapasitas dan SOC awal baterai, jadwal atau besaran beban fleksibel | Profil PV, SOC minimum, energi beban kritis tak terpenuhi, rugi dan energi PV tidak terpakai. Bandingkan kasus TV aktif dengan jadwal penghematan. |
| Angin dan pompa | Jadwal pompa, profil angin sintetis yang diketahui, serta satu parameter penyimpanan | Liter terkumpul, durasi beban lampu tidak terlayani, SOC akhir, kurva daya dan interval proteksi. Tampilkan target contoh **600 L** dan **0 menit** lampu padam. |
| Mikrohidro | Pilihan atau jadwal bukaan, tinggi jatuh bersih dan efisiensi, profil debit atau beban sintetis | Minimum debit tersisa, durasi di bawah target studi, dan energi kebutuhan desa yang tak terpenuhi. Kasus contoh memakai target **18 L/s** di ruas sebelum aliran turbin kembali. |

Gunakan kembali perhitungan lab yang sudah ada. Tetapkan batas parameter berdasarkan domain model dan tampilkan profil berdasarkan waktu. Nilai rating, cuaca, dan debit berasal dari fixture sintetis atau sumber yang dinyatakan. Tambahkan rujukan pada konsep yang dibahas serta bedakan parameter studi dari ambang peraturan atau data perangkat nyata.

## Fase 5 · Ketahanan dan sensitivitas

Tambahkan tiga studi terarah yang memakai format bukti yang sama. Batas studi dan penyebab hasil harus terlihat dari UI dan ekspor.

1. **Kehilangan satu aset Arunika.** Tetapkan aset dan waktu mulai/akhir gangguan, keadaan sakelar, serta beban kritis yang dinilai. Tampilkan bagian yang terisolasi, daya terlayani, ENS, dan lama pelanggaran. Bila jaringan menyediakan alternatif radial yang valid, bandingkan pilihan alih pasokan. Cakupan N−1 dinyatakan sebagai daftar kontingensi yang benar-benar diuji.
2. **Padam terjadwal pada mikrogrid PV dan baterai.** Bandingkan kondisi tanpa dan dengan strategi penyimpanan untuk profil beban kritis yang sama. Rekam awal/akhir padam, SOC awal, batas kW dan kWh, prioritas beban, durasi layanan, serta ENS. Model operasi pulau memakai neraca energi dan persyaratan kelayakan sumber yang terdokumentasi.
3. **Sensitivitas studi.** Jalankan acuan dan perubahan terkontrol, misalnya beban puncak lebih tinggi atau produksi surya lebih rendah. Publikasikan nilai masukan dan tampilkan metrik yang pertama melewati batas. Nyatakan interval dan variasi yang diuji agar pembaca dapat mengulangnya.

## Fase 6 dan 7 · Penerimaan dan rilis

Uji build melalui rute normal dan tautan langsung, termasuk penyimpanan lama, keyboard, layar sempit, hasil tanpa 3D, pengulangan hasil dari JSON, unduhan CSV, dan kondisi gagal. Rute dokumentasi serta tautan navigasi harus terbaca tanpa JavaScript. Tambahkan event tahap studi dengan daftar properti terbatas jika analitik diaktifkan, dan dokumentasikan apa yang diproses di browser. Hindari pengiriman angka engineering, profil, konfigurasi, file, dan isi ekspor. Verifikasi pemuatan viewport awal dan catat ukuran aset. Pisahkan pemuatan diorama dari panel sampai pengguna membuka 3D atau UI memang memerlukannya.

Serahkan ringkasan perubahan, commit kandidat, perintah tes dan hasilnya, rekaman perbandingan EV dan Arunika, bukti benchmark, tangkapan layar desktop dan HP potret, serta keterbatasan yang berdampak pada hasil. Dokumen dan simulasi harus dapat dibuka dari hasil build. Untuk rilis produksi dalam lingkup Goal, ikuti [README](README.md) dan checklist fase 7. Uji lalu unggah artefak yang sama dengan hash rilis lengkap. Selesaikan smoke test domain publik sebelum menyatakan rilis selesai.

## Instruksi Goal siap salin

> Implementasikan seluruh fase wajib di `C:\SmartGridTwin\ENGINEERING_IMPROVEMENT_PLAN.md` dan tutup `C:\SmartGridTwin\ENGINEERING_IMPROVEMENT_CHECKLIST.md` dengan bukti tiap kriteria. Kerjakan secara otonom dari baseline hingga build kandidat, verifikasi numerik, QA browser, dan serah terima. Ambil keputusan rutin dalam lingkup rencana tanpa meminta persetujuan saya. Selesaikan regresi dan kendala yang bisa dipulihkan, dan lanjutkan pekerjaan independen bila ada hambatan eksternal. Tandai selesai setelah seluruh kriteria wajib terverifikasi. Laporkan pembatas eksternal yang tetap menghalangi kriteria tertentu beserta hasil yang sudah dapat digunakan.

Jika publikasi produksi masuk dalam Goal yang sama, tambahkan kalimat berikut.

> Setelah seluruh kriteria lokal lulus, lanjutkan fase 7 sampai artefak commit `main` terbit di `smartgridtwin.com` dan smoke test publik lulus. Gunakan jalur rilis repo dan akses yang sudah tersedia. Pulihkan rilis terakhir yang terverifikasi bila ada regresi produksi yang memenuhi kriteria pemulihan.
