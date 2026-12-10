# Rencana P0 dan P1 Workspace Proyek Arunika

**Hasil akhir.** Engineer dapat menduplikasi Arunika menjadi proyek lokal, memasukkan jaringan dan profil bebannya sendiri, mengunci kebutuhan yang harus dilayani, membandingkan perubahan desain pada basis yang sama, lalu membuka kembali proyek beserta bukti hasilnya. Goal yang menjalankan rencana ini selesai setelah artefak teruji dipublikasikan ke `smartgridtwin.com` dan pemeriksaan domain publik lulus. Gunakan [checklist penerimaan](ARUNIKA_WORKSPACE_CHECKLIST.md) bersama dokumen ini.

Studi live yang diaudit memakai rilis `4f0ed99`. Ketika permintaan pabrik diturunkan dari 14 MW ke 4 MW, UI masih memakai judul 14 MW dan memperlihatkan energi tak terlayani nol untuk alternatif. Nilai itu benar terhadap permintaan baru 4 MW. P0 membuat perbedaan antara kebutuhan pelanggan, batas layanan, dan perubahan desain terlihat serta terjaga di mesin. P1 menerapkan kontrak tersebut ke proyek yang bisa dimiliki dan diubah pengguna. [Studi sambungan](https://smartgridtwin.com/studi/sambungan-arunika/) · [Perhitungan saat ini](engineering/arunika.mjs)

## Mandat eksekusi dan urutan kerja

Jalankan seluruh fase, termasuk publikasi produksi, dalam satu Goal. Selesaikan pilihan implementasi rutin, perbaiki regresi, dan ulangi verifikasi secara mandiri. Gunakan jalur Git, QA, dan Cloudflare yang tersedia pada repo. Jika izin, aturan cabang, kredensial, atau kondisi platform benar-benar memblokir sebuah langkah, lanjutkan pekerjaan yang independen dan rekam penghalang beserta langkah terakhir yang lulus. Status Goal mengikuti hasil yang sudah terbukti.

| Fase | Hasil yang harus bisa digunakan | Prasyarat untuk lanjut |
| --- | --- | --- |
| 0. Baseline | Bukti reproduksi temuan 14 MW, kontrak rute dan ekspor, serta rilis sehat sebelumnya | Rilis dan checkout diidentifikasi |
| 1. P0 | Studi sambungan menjaga satu basis. Perubahan kebutuhan menghasilkan skenario dengan acuan baru | Kasus pembanding legal dan perubahan basis lulus tes |
| 2. P1 model dan data | Proyek radial, editor, profil CSV, simpan lokal, dan pemulihan proyek | Satu fixture pengguna sintetis lolos validasi serta bisa dibuka ulang |
| 3. P1 studi proyek | Sambungan normal, gangguan satu aset, dan sensitivitas memakai revisi proyek yang sama | Bukti tiga alur terhubung ke input, revisi, serta versi mesin |
| 4. QA kandidat | Tes, dokumentasi, manifest artefak, dan bukti lengkap dari build kandidat | Semua kriteria lokal lulus |
| 5. Deploy dan smoke | Artefak dari commit `main` terbit, versi dan alur proyek terverifikasi di domain publik | Rilis sehat dan bukti tersedia |

Pilihan lingkup tahap ini adalah jaringan distribusi radial seimbang, satu sumber kaku, dan perhitungan deret waktu kuasi-statis. Transformator dapat dimodelkan sebagai impedansi seri ekuivalen yang dirujuk ke basis tegangan yang sama. Studi gangguan mencakup satu aset yang dibuka pada waktu tertentu. Ruang lingkup lanjutan untuk proyek tersendiri mencakup model per fasa, jaringan meshed, rasio trafo antarlevel tegangan, rangkaian alih pasokan otomatis, analisis hubung singkat, dan validasi pengukuran lapangan. Simpan input proyek, profil, dan hasil di browser serta file ekspor pengguna. [Mesin radial](engineering/radial.mjs) · [Metodologi publik](https://smartgridtwin.com/metodologi/)

## Fase 0 · Baseline yang dapat diulang

Mulai dari `main` yang berlaku dan baca [prosedur repo](README.md). Catat SHA yang benar-benar disajikan oleh `/release.json`, status kode, deployment sehat Cloudflare, dan bukti yang tersedia untuk pemulihan. Reproduksi kasus 14 MW dengan batas 4 MW, kemudian ubah permintaan menjadi 4 MW pada build sebelum perbaikan. Simpan screenshot, output per metrik, dan contoh JSON/CSV dari kedua run sebagai pembanding migrasi. Ambil sampel ekspor v1 sebelum skema berubah. Jalankan suite baseline dan catat tes yang sudah gagal atau tersedia sebatas fixture. Deployment yang diaudit sebelumnya adalah `83edaf8d-ccf9-478f-a3df-ff321d97adff`; verifikasi ulang kandidat pemulihan saat Goal dimulai. [Manifest publik](https://smartgridtwin.com/release.json) · [Checklist rilis sebelumnya](ENGINEERING_IMPROVEMENT_CHECKLIST.md)

## Fase 1 · P0 Mengunci basis perbandingan

### Identitas yang dipakai mesin

Tentukan basis sebelum run pertama. Basis menyimpan profil kebutuhan **P dan Q per ID beban dan interval**, identitas beban yang harus dilayani, sumber profil, horizon dan timestamp, serta aturan penerimaan dan definisi metrik. Jika prioritas atau kondisi sumber eksternal memengaruhi penilaian, rekam yang berlaku di basis atau konteks sesuai jenis studi. Simpan nilai yang sudah dinormalisasi dalam satuan kanonik. Gunakan hash deterministik untuk mengikat basis, model, dan skenario yang benar-benar dikonsumsi solver. Timestamp ekspor merupakan metadata dan dikecualikan dari identitas numerik.

| Rekaman | Isi minimum | Kapan dibuat baru |
| --- | --- | --- |
| **Basis penilaian** | ID beban, kebutuhan P dan Q tiap interval, horizon dan waktu, kriteria serta batas, dan asal profil | Ada perubahan kebutuhan, waktu, definisi layanan, atau kriteria |
| **Revisi model** | ID aset, konektivitas, parameter jaringan, referensi profil, Sumber, basis satuan, dan model pendahulu | Ada edit topologi, rating, impedansi, atau properti yang memengaruhi perhitungan |
| **Skenario pengujian** | Jenis studi, perubahan yang disengaja, jendela waktu kejadian, aturan layanan, serta parameter pembeda | Ada edit pada aksi seperti pembatasan daya, aset yang dibuka, atau pengali sensitivitas |
| **Hasil** | ID run, hash ketiga rekaman, versi mesin, status komputasi, data per interval, metrik, dan status tiap aturan | Run selesai atau dihentikan sesuai status komputasi. Rekaman lama tetap merujuk ke input aslinya |

Klasifikasikan dua mode sejak awal. **Bandingkan desain** menjalankan dua alternatif terhadap basis yang identik. Perubahan yang diizinkan mencakup rating, impedansi, dan batas layanan, dengan kebutuhan tetap mengikuti ID beban pada basis. **Uji perubahan kebutuhan** membuat basis anak, menyebutkan kebutuhan yang berubah, dan membuat acuan baru sebelum membandingkan desain pada basis itu. Kedua basis dapat ditinjau berdampingan sebagai skenario permintaan, dengan label berbeda dan tanpa rekomendasi kelayakan bersama.

Kunci pemeriksaan di lapisan pemanggil mesin. UI yang menyembunyikan atau menonaktifkan input adalah bantuan bagi pengguna dan harus sejalan dengan kontrak mesin. Perubahan basis lewat state lama, impor, atau cara lain harus tetap menghasilkan basis baru dan status yang benar. Urutkan ID dan interval secara kanonik setelah validasi agar urutan baris CSV tidak membuat dua basis identik tampak berbeda. Gunakan data yang sama untuk menghitung ringkasan di layar, JSON dan CSV.

### Hasil dan pengalaman pengguna

- Tampilkan **Kebutuhan kontrak 14 MW** sebagai basis baca pada studi contoh, diikuti jadwal **09.00–21.00**, horizon 24 jam dengan langkah 15 menit, dan identitas basis. Kontrol **Batas layanan pabrik** mengubah setpoint pelayanan. Aksi **Buat skenario kebutuhan baru** membuka jalan untuk mengganti permintaan dengan label dan acuan yang baru.
- Tampilkan **diminta**, **terlayani menurut model**, **energi tidak terlayani (ENS)**, pembebanan maksimum, dan margin dalam ringkasan. Pada contoh cap 4 MW, hasil menerangkan bahwa feeder memenuhi batas dan permintaan pabrik belum terpenuhi. ENS nol pada run overload hanya menyatakan asumsi pemenuhan beban pada perhitungan tersebut. Kriteria loading tetap melanggar.
- Terapkan aturan keputusan yang eksplisit. Basis berbeda diberi status **Tidak setara** dan ringkasan perbandingan desain ditahan. Run dengan data wajib atau solusi yang tidak lengkap diberi **Belum dapat dinilai** dengan alasan dan cakupan interval. Pada run lengkap, satu kriteria wajib melanggar menghasilkan **Melanggar**, sedangkan semua kriteria wajib terpenuhi menghasilkan **Memenuhi**. Gunakan nilai sebelum pembulatan untuk penilaian. Saat pengguna mengubah pengaturan, tandai hasil lama dengan revisi asalnya dan minta run baru sebelum hasil itu dipakai sebagai bukti konfigurasi saat ini.
- Pertahankan pembukaan ekspor `/1` yang sah. Migrasikan basis dan alternatif berdasar input asli, hitung ulang hasil, dan tampilkan label arsip atau rujukan ulang bila basis acuan berbeda. Ekspor baru menyimpan versi skema, status keterbandingan, serta referensi basis dan revisi. Berkas cacat, skema lebih baru yang belum didukung, dan hasil yang dipalsukan tidak boleh mengganti proyek aktif atau membuat klaim penerimaan. [Kontrak studi saat ini](engineering/study.mjs)

### Kasus rujukan P0

Angka di bawah berlaku untuk fixture Arunika yang dirilis. Gunakan nilai kanonik untuk tes numerik dan pembulatan berikut untuk smoke browser. Pertahankan fixture ini sebagai uji regresi. Fixture baru untuk proyek pengguna boleh punya hasil berbeda jika versi, input, dan rujukannya dapat ditelusuri.

| Kasus | Permintaan dan batas | Hasil wajib |
| --- | --- | --- |
| Sambungan langsung | 14 MW, batas 14 MW, F1 eksisting | F1 sekitar **139,88%**. ENS pabrik **0 MWh** untuk asumsi layanan di run. Loading dan keputusan studi **Melanggar**. |
| Pembatasan | 14 MW, batas 4 MW, F1 eksisting | F1 sekitar **96,98%**. Permintaan **168 MWh**, layanan **48 MWh**, ENS **120 MWh**. Batas feeder **Memenuhi**, layanan dan keputusan studi **Melanggar**. |
| Permintaan diturunkan | 4 MW, batas 4 MW, F1 eksisting | Basis baru berlabel 4 MW. ENS **0 MWh** terhadap 4 MW. Perbandingan desain dengan basis 14 MW berstatus **Tidak setara**. |
| Feeder diperkuat | 14 MW, batas 14 MW, F1 diperkuat | F1 sekitar **90,48%**. ENS pabrik **0 MWh** dan kriteria studi contoh **Memenuhi**. |
| Data atau solve gagal | Profil wajib hilang atau solver tidak konvergen | Alasan dan lokasi kegagalan tercatat. Keputusan terkait **Belum dapat dinilai** dan bukti menyebut cakupan yang hilang. |

## Fase 2 · P1 Workspace proyek Arunika

### Permukaan pengguna

Jadikan `/workspace/` pintu masuk proyek yang menampilkan **Duplikat Arunika**, daftar proyek lokal, dan **Buka proyek dari berkas**. Tautkan dari studi Arunika. Letakkan penyuntingan dan analisis pada rute proyek yang stabil sesuai pola build statis repo. Studi contoh dan permalink lama tetap menjadi jalur pemula. Diagram satu garis dibangun dari aset yang sama dengan tabel model dan hasil solver. Pengguna dapat memilih aset di diagram atau tabel untuk membuka kontrol yang setara, lalu menavigasi kembali dari temuan ke aset dan waktu.

| Area workspace | Kemampuan rilis pertama |
| --- | --- |
| Proyek | Beri nama, duplikasi, buka lagi setelah reload, dan ekspor atau impor proyek utuh. Template bawaan mempunyai salinan independen saat diduplikasi. |
| Topologi | Kelola bus, hubungkan feeder atau trafo ekuivalen antarbus, dan tempatkan beban pada bus. Ubah satu sumber kaku, rating, dan impedansi dengan satuan yang terlihat. Beri label ID tetap untuk semua referensi. |
| Beban dan data | Ubah parameter beban, tetapkan ID layanan, lihat profil per waktu, dan impor CSV P/Q. Profil sintetis Arunika tetap tersedia sebagai contoh. |
| Revisi | Pisahkan draf dari revisi tersimpan. Simpan revisi baru, kembali membuka revisi lama, dan gunakan revisi tertentu sebagai acuan atau alternatif. Gunakan ID dan hash yang dirujuk oleh setiap run. |
| Studi dan bukti | Pilih mode normal/sambungan, gangguan satu aset, atau sensitivitas. Jalankan terhadap revisi aktif, lalu periksa ringkasan, detail per aset, diagram, dan CSV/JSON. |

### Validasi model, satuan, dan profil

- Gunakan `radialNetwork` dan `solveRadial` yang sudah ada, dengan input proyek terstruktur melalui satu pemetaan kanonik. Verifikasi satu sumber, jaringan dasar radial, bus dan sambungan yang valid, ID unik, basis tegangan line-to-line yang positif, impedansi seri dan rating yang sah, serta beban pada bus yang ada. Tampilkan pesan untuk loop, bus ganda, aset yang masih dirujuk, unit yang ambigu, atau profil yang belum terpasang. Pemutusan yang disengaja pada mode gangguan boleh mengisolasi bus dan hasilnya harus menghitung beban yang tidak terlayani. [Mesin radial saat ini](engineering/radial.mjs)
- Jika beberapa beban berada pada bus yang sama, jumlahkan P/Q untuk solver dan simpan kebutuhan serta layanan per ID beban untuk penilaian ENS. Pemindahan beban ke bus lain mempertahankan ID layanan. Jika revisi menghapus ID yang diwajibkan basis, minta basis baru sebelum evaluasi desain. Pemutusan aset dalam studi gangguan tetap membawa kebutuhan dari basis sehingga isolasi terlihat sebagai ENS.
- Untuk rilis pertama, gunakan profil 24 jam langkah 15 menit dengan timestamp ISO 8601 ber-offset. Sediakan contoh `timestamp,load_id,p_kw,q_kvar`. Gunakan `load_id` stabil, P nonnegatif untuk beban, serta konvensi Q positif untuk beban induktif. Validasi semua kombinasi ID beban dan 96 interval, duplikat, data hilang, rentang waktu, serta satuan sebelum mengaktifkan run. Tampilkan pratinjau hasil validasi, asal profil, dan pembatalan. Perlakukan impor sebagai pembaruan eksplisit pada basis. Pertahankan draf yang sedang dipakai bila validasi berkas gagal.
- Versikan skema proyek dan bukti. Berkas proyek utuh minimal membawa `schemaVersion`, ID dan nama proyek, revisi, model dan profil lengkap, basis, skenario tersimpan, dan bukti atau manifest yang dibutuhkan untuk mengulang hasil. Simpan referensi asal template dan data. Jika identitas yang diimpor sudah ada dan isinya berbeda, sediakan buka sebagai salinan atau revisi baru dengan keputusan eksplisit. Validasi sebelum penulisan agar data lama tetap bisa dibuka setelah kegagalan parsial. Pada dua tab, tangani konflik revisi tanpa menimpa hasil lain.
- Kirim ke analitik hanya kategori interaksi yang diizinkan. Nama proyek, ID aset pengguna, profil, konfigurasi, dan isi ekspor tetap lokal. Escape nama dan data yang ditulis ke HTML/CSV. Saat simpan lokal terbatas atau gagal, tampilkan status yang jelas dan pertahankan akses ekspor jika data masih tersedia dalam sesi.

## Fase 3 · Satu model proyek untuk tiga tipe studi

| Mode | Variabel yang diubah | Basis dan hasil yang harus terlihat |
| --- | --- | --- |
| Normal dan sambungan | Revisi desain atau setpoint batas layanan | Perbandingan desain memakai kebutuhan, horizon dan kriteria yang sama. Laporkan tegangan, loading, rugi, layanan, ENS dan pembatasnya. |
| Gangguan satu aset | Aset, waktu mulai dan pulih | Pakai model proyek yang sama dan profil normal yang sama. Tampilkan bagian terisolasi, durasi, beban kritis jika ditandai, dan ENS. Rekam perubahan kejadian sebagai skenario. |
| Sensitivitas | Pengali beban atau profil terpilih | Nyatakan input yang berubah sebagai variasi, simpan basis anak, dan tampilkan ambang yang terlewati pada tiap keadaan. Jika pengguna membandingkan dua desain di satu variasi, gunakan satu basis variasi untuk keduanya. |

Satu penyuntingan aset, misalnya penguatan F1, harus memakai parameter yang sama di ketiga mode ketika revisi itu dipilih. Run historis menampilkan revisi dan kondisi yang lama. Kembalikan detail waktu dan aset yang sama pada diagram, tabel, dan hasil ekspor. Model dan bukti dapat dibuka ulang dari file di profil browser bersih. Uji ulang kasus analitis, fixture OpenDSS yang sudah ada, dan satu fixture proyek pengguna sintetis yang topologi atau profilnya berbeda dari Arunika. Gunakan toleransi rujukan yang didokumentasikan dan jelaskan status bukti di UI. [Sumber angka dan toleransi](engineering/validation/reference-input.json) · [Output acuan OpenDSS](engineering/validation/opendss-reference.json)

## Fase 4 · Penerimaan kandidat

Jalankan suite unit/numerik serta browser dengan build yang akan diterbitkan. Uji melalui tombol dan tautan biasa, termasuk tautan langsung ke rute baru dan semua rute terdahulu yang terdampak. Cakup mode tanpa WebGL, lebar 360/390 px dan desktop, keyboard, kegagalan impor atau simpan, reload, serta buka kembali file di profil bersih. Simulasikan pemuatan JavaScript lambat dan hindari kontrol aktif sebelum handler siap. Saat tautan navigasi memakai fallback analitik, tes harus menunggu URL tujuan. Pastikan endpoint statis, canonical, sitemap, dan halaman metodologi mengikuti rilis.

Gunakan `npm test`, `npm run build`, `npm run test:engineering`, `npm run test:browser` lewat preview dari `npm run qa`, serta `npm run test:analytics` jika navigasi atau telemetri perlu diperiksa. Adaptasikan jalur Playwright melalui variabel repo. Rekam hasil dan SHA build. Simpan bukti dalam lokasi kerja yang tidak ikut terbit, misalnya `qa/arunika-workspace/`, dengan contoh fixture sintetis, screenshot, laporan regresi, dan ekspor sebelum–sesudah.

## Fase 5 · Deploy produksi dan keputusan selesai

1. Ikuti jalur rilis repo untuk memasukkan perubahan ke commit `main` yang bisa dipublikasikan. Rekam SHA target, identitas rilis sehat sebelumnya, dan cara pemulihannya. Periksa kembali cabang dan komit ketika produksi berada pada versi yang lebih baru dari baseline.
2. Bangun dari SHA lengkap dengan `SMARTGRID_RELEASE_SHA`. Jalankan tes terhadap artefak `dist/` tersebut, dokumentasikan jumlah berkas, checksum, rute kritis, dan pasangan versi solver dengan sha Git. Unggah artefak yang sama ke Cloudflare Pages `smartgridtwin-com` sebagai rilis produksi `main`. [Prosedur repo](README.md)
3. Pantau sampai deployment selesai. Verifikasi `/release.json` di domain publik terhadap SHA dan identitas build. Jalankan smoke pada beranda, studi sambungan lama, workspace proyek baru, import/export, reload, dan kontrol analitik yang terdampak. Buktikan kasus 14→4 tidak dianggap sebagai alternatif yang memenuhi kontrak 14 MW, serta angka referensi pembatasan dan penguatan.
4. Jika domain menyajikan SHA yang keliru, pembandingan masih bisa meluluskan kebutuhan yang berbeda, proyek gagal dibuka, atau rute lama rusak, diagnosis lalu lakukan pemulihan ke rilis sehat sesuai prosedur repo bila kegagalan terbukti di produksi. Verifikasi pemulihan. Perbaiki kandidat, uji ulang, dan lanjutkan sampai versi target benar-benar terbit dengan smoke hijau. Kegagalan harness QA diperbaiki lalu diuji ulang terhadap commit publik yang sama.
5. Catat SHA produksi, ID deployment, waktu verifikasi WIB, hasil tes, dan lokasi bukti. Checklist selesai mencantumkan kondisi yang benar-benar dilihat. Jika dokumentasi penerimaan dibuat setelah rilis, cantumkan SHA aplikasi yang disajikan domain.

## Instruksi Goal siap salin

> Buat dan jalankan Goal untuk mengimplementasikan P0 dan P1 SmartGridTwin sesuai `C:\SmartGridTwin\ARUNIKA_WORKSPACE_IMPLEMENTATION_PLAN.md` dan `C:\SmartGridTwin\ARUNIKA_WORKSPACE_CHECKLIST.md`. Kerjakan seluruh fase secara otonom, mulai dari mereproduksi temuan perbandingan 14 MW, mengunci basis Arunika dan memisahkan perubahan permintaan, hingga workspace proyek lokal yang dapat menyunting jaringan, mengimpor profil CSV, menyimpan revisi, dan mengulang studi normal, gangguan satu aset, serta sensitivitas. Ambil keputusan rutin dalam ruang lingkup rencana tanpa menunggu persetujuan saya. Jalankan tes numerik dan QA, selesaikan regresi, lalu deploy artefak teruji dari commit `main` ke proyek Cloudflare Pages `smartgridtwin-com`. Verifikasi versi, pembandingan 14→4, pembukaan ulang proyek, ekspor, dan rute lama di `smartgridtwin.com`. Gunakan jalur pemulihan repo bila rilis mengalami regresi produksi yang memenuhi kriteria pemulihan, lalu teruskan sampai rilis target sehat. Tandai Goal selesai setelah semua kriteria wajib memiliki bukti. Laporkan hambatan eksternal yang tetap menghalangi pekerjaan setelah jalur yang tersedia dicoba.
