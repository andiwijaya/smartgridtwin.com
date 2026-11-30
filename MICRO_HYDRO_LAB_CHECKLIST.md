# Micro Hydro Lab · Misi Desa Tepi Sungai

## Keputusan misi

- [x] Micro Hydro Lab direncanakan sebagai mode mandiri dengan misi Desa Tepi Sungai.
- [x] Pemain mulai sebagai operator PLTMH yang sudah terpasang dan langsung memilih bukaan pintu air.
- [x] Target ganda misi adalah memenuhi kebutuhan listrik desa dan menjaga debit tersisa di sungai minimal 18 L/s.
- [x] Batas 18 L/s menjadi target penilaian. Pemain mendapat peringatan sebelum melanjutkan dan dapat menerapkan pilihannya. Waktu di bawah target dicatat sebagai pelanggaran misi.

## Sistem dan parameter awal

Diorama menampilkan pintu pengambilan air, pipa pesat, turbin, generator, dan desa. Air terbagi antara sungai alami dan jalur turbin, lalu kedua jalur bertemu setelah rumah pembangkit. Target 18 L/s berlaku di ruas sungai antara pengambilan air dan titik pengembalian air turbin.

| Bukaan | Debit sasaran ke turbin | Perkiraan daya listrik |
|---|---:|---:|
| Rendah | 15 L/s | 0,77 kW |
| Sedang | 25 L/s | 1,28 kW |
| Tinggi | 35 L/s | 1,79 kW |

Perkiraan awal memakai tinggi jatuh bersih tetap 8 m dan efisiensi gabungan turbin serta generator 65%. Debit aktual dibatasi oleh air yang tersedia dan kapasitas turbin. Daya dihitung dari debit aktual, tinggi jatuh bersih, dan efisiensi. Angka pada tabel adalah parameter misi virtual.

## Alur satu hari

Jalankan misi dari pukul 06.00 hingga 06.00 keesokan hari, sekitar empat menit waktu berjalan di luar jeda. Kondisi awal, debit sungai, dan kebutuhan desa sama pada setiap percobaan.

| Jam simulasi | Debit sungai | Kebutuhan desa | Bukaan yang memenuhi kedua target | Debit tersisa |
|---|---:|---:|---|---:|
| 06.00–10.00 | 45 L/s | 1,10 kW | Sedang | 20 L/s |
| 10.00–15.00 | 36 L/s | 0,70 kW | Rendah | 21 L/s |
| 15.00–20.00 | 60 L/s | 1,55 kW | Tinggi | 25 L/s |
| 20.00–06.00 | 47 L/s | 1,10 kW | Sedang | 22 L/s |

- [x] Siapkan tombol **Mulai misi**, **Jeda**, dan **Lanjutkan**, serta tiga pilihan bukaan pintu.
- [x] Jeda otomatis pada pukul 10.00, 15.00, dan 20.00, sebelum kondisi fase baru mulai dinilai.
- [x] Saat dijeda, tampilkan dampak pilihan bukaan pada fase yang akan dijalankan. Penilaian durasi berjalan kembali setelah pemain menekan **Lanjutkan**.
- [x] Jika pilihan menghasilkan debit tersisa di bawah 18 L/s, beri peringatan yang menyebutkan perkiraan debit dan batas misi sebelum pemain menekan **Lanjutkan**.
- [x] Jika pemain meneruskan pilihan tersebut, catat durasi debit di bawah 18 L/s. Catat durasi kekurangan daya secara terpisah.
- [x] Teruskan misi sampai pukul 06.00 meskipun salah satu target sempat terlewat.

## Kalibrasi analitis

Dengan tinggi jatuh bersih 8 m dan efisiensi 65%, daya listrik dalam watt dihitung sebagai **9,81 × debit ke turbin dalam L/s × 8 × 0,65**. Perhitungan memakai kapasitas aliran yang mencakup 35 L/s dan kapasitas listrik yang dapat menyalurkan perkiraan daya 1,78542 kW pada bukaan Tinggi. Debit tersisa di ruas sungai dihitung dari debit masuk dikurangi debit ke turbin.

| Fase | Kebutuhan desa | Bukaan yang disesuaikan | Daya tersedia | Debit tersisa | Daya dengan tetap Sedang | Debit tersisa dengan tetap Sedang |
|---|---:|---|---:|---:|---:|---:|
| 06.00–10.00 | 1,100 kW | Sedang | 1,275 kW | 20 L/s | 1,275 kW | 20 L/s |
| 10.00–15.00 | 0,700 kW | Rendah | 0,765 kW | 21 L/s | 1,275 kW | **11 L/s** |
| 15.00–20.00 | 1,550 kW | Tinggi | 1,785 kW | 25 L/s | **1,275 kW** | 35 L/s |
| 20.00–06.00 | 1,100 kW | Sedang | 1,275 kW | 22 L/s | 1,275 kW | 22 L/s |

| Hasil 24 jam | Bukaan yang disesuaikan | Bukaan tetap Sedang |
|---|---:|---:|
| Durasi debit di bawah 18 L/s | 0 menit | 5 jam |
| Debit tersisa terendah | 20 L/s | 11 L/s |
| Durasi kekurangan listrik | 0 menit | 5 jam |
| Energi kebutuhan desa yang tak terpenuhi | 0 kWh | 1,3735 kWh |

- Pada 10.00–15.00, perubahan dari Sedang ke Rendah menambah debit tersisa dari 11 ke 21 L/s. Daya 765,18 W masih memenuhi kebutuhan 700 W.
- Pada 15.00–20.00, bukaan tetap Sedang kekurangan 274,7 W selama lima jam. Bukaan Tinggi memenuhi beban 1.550 W dan menyisakan 25 L/s.
- Margin terkecil strategi yang disesuaikan adalah 2 L/s di atas target aliran pada pagi hari dan 65,18 W di atas kebutuhan desa pada fase debit lemah.
- Gunakan angka ini sebagai acuan pengujian. Saat fase berganti, pratinjau memakai kondisi baru dan durasi penilaian bertambah setelah pemain menekan **Lanjutkan**.

## Tampilan dan hasil

- [x] Tampilkan **daya tersedia terhadap kebutuhan desa** dan **debit tersisa terhadap batas 18 L/s** sebagai dua indikator utama.
- [x] Perlihatkan kedua jalur air pada diorama dan tandai lokasi pengukuran debit tersisa sebelum jalur turbin kembali ke sungai.
- [x] Letakkan kontrol pintu di samping diorama pada desktop dan di atasnya pada HP.
- [x] Nyatakan misi berhasil jika durasi kekurangan listrik dan durasi debit di bawah target sama-sama nol.
- [x] Tampilkan hasil percobaan berdampingan dengan pembanding **Bukaan tetap Sedang**, menggunakan profil debit dan kebutuhan yang sama.

## Rancangan layar desktop dan HP

### Layar siap mulai

- Tampilkan judul **Micro Hydro Lab · Desa Tepi Sungai** dan tujuan **Penuhi kebutuhan listrik desa dan jaga debit tersisa minimal 18 L/s sampai pukul 06.00 besok.**
- Pada **Hari 1 · 06.00**, bukaan awal **Sedang**. Panel menampilkan **1,28 / 1,10 kW** pada kartu **Listrik desa** dan **20 / 18 L/s** pada kartu **Debit tersisa**. Beri keterangan teks **Kebutuhan terpenuhi** dan **Target terpenuhi**.
- Tombol **Mulai misi** menjalankan jam. Gunakan warna, label, dan animasi untuk memperlihatkan jalur sungai alami serta air menuju turbin. Tandai **Debit tersisa** sebelum titik pengembalian air turbin.

| Bagian | Desktop | HP potret |
|---|---|---|
| Jam dan dua indikator | Jam di samping judul, kedua kartu indikator dalam satu baris. | Jam dekat judul. Kedua indikator tampil ringkas dengan satuan dan status yang bisa dibaca pada layar sempit. |
| Kontrol pintu air | Panel di samping diorama. Tiga pilihan bukaan, pratinjau, peringatan, dan tombol utama berdekatan. | Panel kontrol di atas diorama. Jika panel tergulir keluar layar saat misi aktif, tampilkan pintasan **Tinjau pintu air** untuk kembali ke kontrol. |
| Diorama | Perlihatkan sungai, pintu pengambilan, pipa pesat, turbin, generator, dan desa. | Diorama di bawah kontrol. Tampilan 2D dapat memperlihatkan dua jalur aliran dengan indikator dan kontrol yang sama. |

### Kontrol pintu air dan pergantian fase

- Sediakan **Rendah 15 L/s**, **Sedang 25 L/s**, dan **Tinggi 35 L/s**. Tampilkan status **Bukaan aktif** dan, saat ditinjau, **Pilihan berikutnya** agar pemain tahu kapan pilihannya mulai berlaku.
- Di misi pertama, saat pilihan bukaan berubah ketika misi sedang berjalan, jeda jam dan tampilkan pratinjau. Terapkan pilihan melalui **Lanjutkan**. Tombol **Jeda** juga tersedia untuk meninjau kondisi sewaktu-waktu.
- Pada pukul **10.00**, **15.00**, dan **20.00**, jeda otomatis dan tampilkan perubahan yang relevan, misalnya **Debit sungai turun dari 45 ke 36 L/s**. Kartu **Pratinjau** menunjukkan angka berdasarkan kondisi fase baru dan bukaan yang dipilih.
- Saat pemain mengganti pilihan, pratinjau daya dan debit langsung berubah. Akumulasi durasi pelanggaran dimulai kembali setelah **Lanjutkan**. Gunakan nilai daya dan debit sebelum pembulatan untuk menentukan status.

### Peringatan sebelum lanjut

| Contoh pilihan | Umpan balik |
|---|---|
| Pukul 10.00, pemain mempertahankan Sedang | Tampilkan **Debit tersisa 11 L/s, di bawah target 18 L/s. Jika dilanjutkan, durasi di bawah target akan dicatat.** Letakkan pesan tepat di atas **Lanjutkan**. |
| Pukul 10.00, pemain memilih Rendah | Debit berubah menjadi **21 / 18 L/s** dan listrik menjadi **0,77 / 0,70 kW**. Kedua kartu menampilkan status target terpenuhi. |
| Pukul 15.00, pemain mempertahankan Sedang | Tampilkan **Daya tersedia 1,28 kW, kebutuhan desa 1,55 kW**. Debit tersisa tetap terlihat dan memenuhi target. |

- Pemain bisa mengganti bukaan atau menekan **Lanjutkan** setelah melihat peringatan. Selama misi berjalan, gunakan status teks **Debit di bawah target** dan **Kekurangan daya** serta tampilkan durasi yang sudah tercatat untuk masing-masing kondisi.
- Jika kedua target terlewat pada waktu yang sama, beri status pada masing-masing kartu. Warna mendampingi teks peringatan. Perubahan peringatan dapat dibacakan oleh pembaca layar.

### Layar hasil pukul 06.00

- Pada **Hari 2 · 06.00**, tampilkan **Hasil misi** dengan status **Berhasil** bila kedua durasi pelanggaran nol. Jika gagal, sebutkan target yang terlewat dan durasinya.
- Desktop menampilkan tabel dengan kolom **Percobaanmu** dan **Bukaan tetap Sedang**. Di HP, gunakan satu blok per metrik dengan kedua nilai berdampingan.

| Contoh hasil | Bukaan disesuaikan | Bukaan tetap Sedang |
|---|---:|---:|
| Kekurangan listrik | 0 menit | 5 jam |
| Debit di bawah 18 L/s | 0 menit | 5 jam |
| Debit tersisa terendah | 20 L/s | 11 L/s |
| Energi tak terpenuhi | 0 kWh | 1,37 kWh |

- **Lihat riwayat** membuka catatan waktu perubahan fase, pilihan pintu, dan pelanggaran. **Coba lagi** mengembalikan misi ke **Hari 1 · 06.00** dengan bukaan Sedang.

### Pemeriksaan tata letak

- [x] Uji desktop dan HP selebar 320 serta 390 piksel. Pastikan dua indikator, ketiga pilihan bukaan, dan tombol lanjut dapat dibaca tanpa gulir horizontal. Target area sentuh tombol minimal 44 piksel.
- [x] Uji jeda otomatis saat pemain sedang melihat diorama di HP. Pintasan membawa pemain ke pratinjau dan pesan sebelum lanjut.
- [x] Verifikasi navigasi pilihan dengan papan ketik serta label kontrol dan status peringatan di pohon aksesibilitas browser.
- [x] Uji tampilan hasil berhasil dan gagal, termasuk perbandingan nilai di HP dan pengembalian kondisi awal melalui **Coba lagi**.

## Kriteria pengujian

- [x] Verifikasi pembagian debit. Debit masuk sama dengan jumlah debit ke turbin dan debit tersisa pada ruas sungai dalam model.
- [x] Uji strategi **Sedang → Rendah → Tinggi → Sedang**. Kedua durasi pelanggaran harus nol.
- [x] Uji bukaan tetap **Sedang**. Pada 10.00–15.00, debit tersisa 11 L/s selama lima jam. Pada 15.00–20.00, kekurangan daya sekitar 0,27 kW selama lima jam.
- [x] Uji pilihan yang memicu peringatan. Pemain bisa memperbaiki bukaan saat jeda atau meneruskannya untuk melihat dampak pada hasil.
- [x] Pastikan nilai tepat 18 L/s memenuhi target debit dan daya yang tepat sama dengan kebutuhan memenuhi target listrik.
- [x] Pastikan pergantian fase memberi waktu untuk melihat pratinjau dan memilih bukaan sebelum penilaian fase baru dimulai.
- [x] Periksa kontrol, peringatan, dan hasil misi pada desktop serta HP.

## Verifikasi rilis

- Misi adaptif selesai di in-app browser desktop dengan status **Berhasil**. Bukaan tetap Sedang selesai di Chrome pada viewport HP dengan status **Gagal**. Hasil keduanya cocok dengan tabel kalibrasi.
- Chrome diperiksa pada lebar 320 dan 390 piksel. Kontrol dan hasil muat tanpa gulir horizontal. Area sentuh tombol utama 44 piksel dan pilihan bukaan 48 piksel.
- Empat tes model Micro Hydro Lab lulus sebagai bagian dari `npm test`. Jalur beranda dan sitemap menyertakan `/micro-hydro-lab/`.

## Fase berikutnya

- [ ] Eksperimen pemilihan lokasi dan perbandingan tinggi jatuh air.

## Referensi

- [Panduan mikrohidro, U.S. Department of Energy](https://www1.eere.energy.gov/water/pdfs/doewater-10107-vol.1-pt1.pdf)
- [Contoh pengaturan aliran minimum, U.S. Department of Energy](https://www.energy.gov/indianenergy/hydaburg-cooperative-association-hada-corporation-1995-project)
