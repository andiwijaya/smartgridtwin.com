# Rencana implementasi beranda SmartGridTwin

**Tujuan.** Saat pertama membuka beranda, pengunjung memahami satu keputusan dalam permainan jaringan listrik dan bisa memilih antara mengelola jaringan atau mencoba misi energi singkat. Gunakan dilema Pabrik Pangan Raya di Lembah Arunika sebagai pembuka. Pertahankan identitas hijau, diorama 3D, dan bahasa Indonesia yang dipakai produk.

**Hasil tahap ini.** Rencana siap digunakan untuk Goal implementasi berikutnya. Lingkup bawaan Goal tersebut berakhir pada hasil build yang teruji secara lokal. Bagian rilis berlaku jika pengguna menyertakan publikasi produksi dalam Goal.

## 1. Susunan halaman dan naskah

| Urutan | Isi yang akan dilihat pengunjung | Tujuan atau perilaku |
| --- | --- | --- |
| Header | Logo SmartGridTwin dan tautan **Tutorial bermain** | Logo kembali ke `/`. Tutorial menuju `/tutorial/`. Tautan ke misi tersedia di pembuka. |
| Pembuka | Label **Simulasi jaringan listrik 3D · Lembah Arunika**. Judul **Pabrik minta listrik. Cukupkah daya kotamu?** | Satu H1. Teks pengantar cukup dua kalimat pendek agar peta dan pilihan tindakan segera terlihat. |
| Pengantar dan pilihan | **Kamu mengelola PLTA yang memasok Kota Arunika. Saat pabrik meminta sambungan, cek cadangan daya sebelum kamu memutuskan.** Tombol utama **Mainkan simulasi jaringan** dan tautan **Coba misi 4 menit** | Tombol membuka `/play/` melalui alur normal, termasuk bagi pemain yang kembali dengan progres tersimpan. Tautan menggulir ke `/#misi-energi`. Empat menit merujuk pada satu lab. |
| Cuplikan permainan | Peta Kota Arunika dan PLTA disertai keterangan **Contoh tawaran · Pabrik Pangan Raya**. Tampilkan **Permintaan baru 14 MW** dan **Jika diterima sekarang, kurang 4,8 MW** | Pengunjung bisa melihat akibat keputusan sebelum masuk ke permainan. Angka menggambarkan satu keadaan dalam simulasi. |
| Pilihan misi | Judul **Pilih misi energi**. Keterangan **24 jam simulasi · sekitar 4 menit bermain per misi**. Tiga kartu mengikuti tabel di bawah. | Pertahankan tujuan jangkar `#misi-energi` dan beri setiap kartu tautan bermain dan tutorialnya sendiri. |
| Setelah tiga kartu | **Kenali komponen pembangkit** dengan satu kalimat tentang panel surya, turbin, dan pintu air | Tautkan sekali ke `/panduan-komponen-energi/` ketika pengunjung sudah mengenal komponennya melalui diorama. |

| Label | Judul kartu | Keputusan yang dijelaskan | Tujuan bermain |
| --- | --- | --- | --- |
| Solar Lab | Jaga kulkas menyala sampai pagi | Pilih kapan mematikan TV agar baterai cukup semalaman. | `/solar-lab/` |
| Wind Lab | Isi tangki 600 liter dengan tenaga angin | Jalankan pompa saat angin cukup sambil menjaga lampu pos pesisir tetap menyala. | `/wind-lab/` |
| Micro Hydro Lab | Nyalakan listrik desa, jaga aliran sungai | Atur pintu air agar debit yang tersisa di sungai minimal 18 L/s. | `/micro-hydro-lab/` |

Pada setiap kartu, gunakan nama aksesibel yang menyebut lab untuk tautan **Main** dan **Tutorial**. Tautan tutorial menuju subhalaman `tutorial/` di bawah rute lab masing-masing. Gunakan gambar diorama di folder `promo/` yang sekarang sudah mewakili ketiga misi.

## 2. Arahan visual dan aset

- **Sumber adegan.** Buka `tutorial/images/tawaran.webp` pada ukuran asli. Cuplikan memperlihatkan PLTA Air Terjun, Kota Arunika, dan panel tawaran. Pada saat itu, pasokan tersedia 29,2 MW dan permintaan kota 20 MW. Tambahan 14 MW menghasilkan kekurangan 4,8 MW. Gunakan dua angka pada panel tawaran sebagai fokus visual. Referensi adegan tersedia di [tutorial pelanggan](https://smartgridtwin.com/tutorial/#pelanggan).
- **Desktop.** Letakkan teks dan dua pilihan di kiri, peta di kanan. Ambil potongan peta yang masih memperlihatkan PLTA dan kota. Pasangkan dengan satu panel keterangan yang terbaca sebagai contoh. Tampilkan label dan angka sebagai teks HTML sehingga tetap tajam saat diperbesar. Keluarkan tombol “Terima” dan “Tolak” dari potongan gambar supaya pembaca memahami di mana mereka bisa mulai bermain.
- **HP.** Urutkan judul, pengantar, dua pilihan, lalu peta dan panel. Letakkan panel tepat di bawah peta jika menutup objek atau menjadi sulit dibaca. Pada 390 × 844, kedua pilihan harus terlihat sebelum menggulir. Pada lebar 360 px, angka, satuan, dan keterangan tetap terbaca tanpa memperbesar layar atau menggulir ke samping.
- **Pemuatan.** Gunakan pratinjau gambar statis dengan dimensi yang dideklarasikan. Pertahankan prioritas muat gambar pembuka dan pemuatan tertunda untuk gambar lab. Pilih satu potongan WebP ringan di `promo/` jika aset asli perlu dipangkas. Ukur total byte gambar pembuka sebelum dan sesudah. Beranda harus dapat menampilkan cerita dan membuka semua tujuan saat JavaScript dimatikan.

## 3. Urutan pengerjaan untuk Goal

1. **Rekam kondisi awal.** Periksa status checkout saat pelaksanaan. Jalankan build awal dan sajikan `dist/` secara lokal. Ambil tangkapan layar awal pada ukuran 1360 × 900 dan 390 × 844. Catat rute dan ukuran berkas gambar yang dimuat pada layar pembuka. Gunakan kondisi awal ini untuk membandingkan hasil dan mengenali kegagalan tes yang sudah ada.
2. **Susun pembuka dan navigasi.** Perbarui struktur, naskah, dan tautan di `index.html`, lalu tata letak di `home.css`. Pertahankan alur penyimpanan permainan melalui tautan normal ke `/play/`. Selaraskan deskripsi halaman dan pratinjau tautan bila isinya berubah. Pertahankan canonical beranda. Sesuaikan versi URL stylesheet ketika CSS berubah.
3. **Siapkan cuplikan dan tata ulang kartu.** Masukkan cuplikan dari adegan asli dan periksa keterbacaan angka pada desktop serta HP. Jika membuat berkas gambar baru, daftarkan berkas itu di `staticFiles` dalam `tools/build-site.mjs` agar ikut terbit di `dist/`. Terapkan urutan label, judul tantangan, keputusan, dan tautan pada setiap kartu. Pertahankan sekurangnya satu rute tutorial untuk tiap permainan.
4. **Perbarui pengujian beranda.** Di `test/browser-pilot.mjs`, pemeriksaan beranda saat ini berada di jalur smoke dan cabang desktop. Pilih tautan utama berdasarkan peran serta nama yang spesifik. Jalankan alur beranda juga pada profil potret. Uji regresi yang relevan melalui tampilan pengguna, termasuk klik pilihan misi dan tautan kartu. Pertahankan pemeriksaan simulator, artikel, dan microgrid yang sudah ada.
5. **Uji build akhir.** Jalankan `npm test`, `npm run build`, lalu `npm run qa` untuk menyajikan hasil build. Pada terminal lain jalankan `npm run test:browser` untuk regresi yang sudah ada. Jalankan perintah browser itu juga dengan `SMARTGRID_SMOKE_URL` menunjuk ke origin server lokal, misalnya `http://127.0.0.1:4192`, agar jalur smoke beranda benar-benar dijalankan. Gunakan port aktual jika berbeda. Repo mendokumentasikan `SMARTGRID_QA_PLAYWRIGHT` bila perlu menunjuk instalasi Playwright yang tersedia.
6. **Serahkan bukti.** Ringkas perubahan, hasil tes, tujuan tautan yang dicoba, perbandingan gambar awal dan akhir, serta temuan yang masih terbuka. Sertakan tangkapan layar akhir desktop dan potret dari build yang diuji. Perbaiki kegagalan akibat perubahan beranda dan ulangi pemeriksaan terkait.

## 4. Kriteria penerimaan

- [ ] **Keputusan terlihat.** Dalam satu bagian pembuka, pembaca bisa mengenali peminta sambungan, besarnya permintaan, dan proyeksi kekurangan daya. Angka 4,8 MW jelas merupakan proyeksi jika tawaran diterima. Teks alternatif menjelaskan isi peta dan panel dapat dibaca dengan pembaca layar.
- [ ] **Tombol utama berfungsi.** Klik dari beranda membuka `/play/` dan peta simulator tampil. Dengan progres yang sudah tersimpan di profil uji, masuk dari beranda mengikuti mekanisme lanjut bermain yang sama.
- [ ] **Jalur singkat berfungsi.** Klik **Coba misi 4 menit** membawa judul pilihan misi ke area pandang. Coba juga kunjungan langsung ke `/#misi-energi`. Ketiga tombol **Main** membuka lab yang sesuai dan layar misi tampil. Ketiga tautan **Tutorial**, tutorial utama, dan panduan komponen membuka halaman dengan judul yang cocok. Verifikasi melalui klik pada build.
- [ ] **Tata letak terbaca.** Periksa 1360 × 900, 768 × 1024, 390 × 844, serta lebar 360 px. Pastikan peta dan keterangan tidak saling menutupi, judul kartu utuh, dan tampilan tablet memberi ruang cukup untuk membaca tiga tantangan. Ubah jumlah kolom sesuai ruang yang tersedia.
- [ ] **Akses dan kualitas teknis.** Gunakan keyboard dari header sampai panduan komponen. Urutan fokus mengikuti urutan baca dan indikator fokus terlihat. Periksa zoom 200%, kontras teks, serta pembeda selain warna untuk kekurangan daya. Pastikan gambar dan CSS termuat dari build, semua tautan tetap dapat dipakai tanpa JavaScript, serta tidak ada kesalahan konsol baru akibat perubahan beranda.
- [ ] **Bukti selesai.** Tes unit, build dan pemeriksaan browser lulus. Tangkapan desktop dan potret menunjukkan hasil sebenarnya. Catat ukuran aset pembuka dan alasan jika bertambah. Kriteria selesai Goal adalah hasil implementasi dan QA yang dapat diperiksa.

## 5. Evaluasi dampak dan rilis

**Uji pemahaman.** Untuk evaluasi dengan pengguna, tampilkan layar pertama selama lima detik, lalu tanyakan “Keputusan apa yang akan kamu ambil dalam permainan ini?” dan “Kalau hanya punya empat menit, kamu mulai dari mana?” Catat jawabannya sebelum memberi petunjuk. Hasilnya membantu memilih revisi naskah berikutnya.

**Pengukuran penggunaan.** Jika data yang tersedia mendukung, bandingkan persentase sesi yang masuk lewat beranda lalu membuka `/play/` atau salah satu dari tiga lab, sebelum dan sesudah rilis. Gunakan periode dengan komposisi hari yang sama dan tampilkan jumlah sesi bersama persentasenya. Pastikan halaman tujuan memang terukur sebelum menarik kesimpulan. Bila pencatatan tujuan belum tersedia, laporkan keterbatasannya. Penambahan pelacakan dan target kenaikan konversi merupakan keputusan pekerjaan tersendiri.

**Jika Goal mencakup produksi.** Ikuti prosedur di `README.md`. Bangun commit `main` yang akan diterbitkan dengan `SMARTGRID_RELEASE_SHA` berisi hash lengkap. Uji artefak `dist/` itu, lalu terbitkan artefak yang sama ke proyek Cloudflare Pages `smartgridtwin-com`. Periksa `/release.json`, aset pembuka, tampilan desktop dan HP, serta kedua jalur masuk di domain publik. Jika salah satu jalur utama rusak, gunakan kembali deployment terakhir yang terverifikasi dan uji rute tersebut.

## Instruksi Goal siap salin

> Implementasikan rencana beranda di `C:\SmartGridTwin\BERANDA_IMPLEMENTATION_PLAN.md` sampai build lokal dan QA selesai. Kerjakan pembuka dengan cuplikan asli tawaran Pabrik Pangan Raya, dua jalur masuk, dan tiga kartu misi. Ikuti naskah, rute, serta kriteria penerimaan dalam dokumen. Gunakan aset dan pengujian repo yang sudah ada, perbaiki regresi terkait, lalu serahkan hasil tes dan tangkapan layar desktop serta HP. Lingkup pekerjaan ini adalah beranda, asetnya, dan pemeriksaan yang diperlukan.

Jika menginginkan rilis produksi pada Goal yang sama, tambahkan kalimat berikut.

> Lanjutkan sampai deploy produksi ke smartgridtwin.com dan verifikasi artefak serta alur pengguna di domain publik sesuai bagian rilis.
