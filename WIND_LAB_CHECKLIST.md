# Wind Lab · Misi Pos Pesisir

## Keputusan misi

- [x] Misi pertama Wind Lab adalah menjaga lampu penanda pos pesisir tetap menyala dan mengisi tangki air sebelum pukul 06.00 keesokan hari.
- [x] Pemain memilih kapan menjalankan pompa berdasarkan daya turbin dan cadangan baterai.
- [x] Turbin sumbu vertikal dengan bilah melengkung pada foto referensi menjadi acuan bentuk diorama.

## Alur dan kondisi awal

- [x] Siapkan rangkaian yang sudah terhubung. Turbin dan generator memasok sistem melalui kontroler angin. Inverter menyuplai lampu dan pompa dari daya yang tersedia dan baterai.
- [x] Mulai pukul 06.00 dengan baterai 55%, lampu menyala, pompa mati, dan tangki kosong.
- [x] Jalankan 24 jam simulasi dalam sekitar empat menit tanpa jeda. Gunakan profil angin, spesifikasi perangkat, dan kondisi awal yang sama setiap kali misi diulang.
- [x] Akhiri misi pukul 06.00 keesokan hari. Nyatakan berhasil jika lampu mendapat daya sepanjang misi dan tangki sudah mencapai target.
- [x] Jika lampu padam, catat durasi padam dan teruskan simulasi sampai pagi.

## Profil angin untuk kalibrasi

| Jam simulasi | Kondisi angin | Perilaku yang ingin ditunjukkan |
|---|---|---|
| 06.00–10.00 | Lemah, sekitar 2–4 m/s | Produksi rendah. Baterai membantu memasok lampu. |
| 10.00–14.00 | Stabil, sekitar 8–10 m/s | Daya cukup untuk menjalankan pompa selama sebagian periode. |
| 14.00–15.00 | Embusan mencapai ambang proteksi | Turbin berhenti menghasilkan listrik. Baterai mengambil alih pasokan yang dapat dilayani. |
| 15.00–18.00 | Mereda, sekitar 5–8 m/s | Turbin kembali berproduksi setelah angin stabil. Pengisian tangki bisa dilanjutkan jika daya cukup. |
| 18.00–06.00 | Lemah, sekitar 2–3 m/s | Lampu mengandalkan baterai. Pengoperasian pompa mempercepat pengosongan baterai. |

## Parameter awal simulasi

Angka berikut merupakan usulan untuk dikalibrasi saat uji misi.

| Komponen | Nilai awal |
|---|---|
| Turbin virtual | Nominal 300 W pada 10 m/s. Mulai berproduksi sekitar 3 m/s. |
| Proteksi turbin | Aktif pada 15 m/s. Turbin kembali beroperasi setelah angin bertahan pada 12 m/s atau lebih rendah selama 10 menit simulasi. |
| Baterai | Kapasitas 400 Wh, isi awal 55%, batas pelepasan 10%. |
| Lampu penanda pos | 15 W, beban prioritas selama 24 jam. |
| Pompa air | 100 W, laju pengisian virtual 5 liter per menit saat mendapat daya penuh. |
| Tangki | Target 600 liter, setara dua jam operasi pompa. |
| Langkah simulasi | Lima menit simulasi per langkah. |
| Jadwal pembanding | Pompa dijadwalkan pukul 20.00–22.00 dengan cuaca, perangkat, kondisi awal, dan target air yang sama. |

- [x] Hitung daya turbin dari kurva daya dan kecepatan angin pada tiap langkah, termasuk ambang mulai, daya nominal, proteksi, dan pemulihan.
- [x] Hitung energi baterai dari daya masuk dan keluar, termasuk rugi-rugi konversi dan batas pelepasan.
- [x] Prioritaskan lampu saat daya terbatas. Hentikan pompa lebih dulu jika pasokan kurang untuk kedua beban.
- [x] Tambahkan air berdasarkan durasi pompa benar-benar mendapat daya penuh. Hentikan pompa otomatis ketika tangki penuh.

## Kalibrasi analitis tiga skenario

Turbin virtual 300 W dan baterai 400 Wh memenuhi kedua target saat pompa dijalankan pada periode angin siang. Profil uji yang disarankan untuk misi pertama memakai 8,2 m/s pada pukul 10.00–14.00.

- Profil perhitungan memakai 2 m/s pada 06.00–10.00, 8,2 m/s pada 10.00–14.00, dan proteksi pada 14.00–15.00. Angin turun ke 5 m/s pada 15.00, sehingga produksi pulih pada 15.10. Angin 2 m/s pada 18.00–06.00 menghasilkan 0 W.
- Daya generator mengikuti kurva kubik antara 3 dan 10 m/s, dengan rumus `300 × (v³ − 3³) / (10³ − 3³)` dalam watt. Di bawah ambang mulai daya 0 W. Daya dibatasi pada 300 W hingga proteksi aktif.
- Efisiensi yang dipakai sebagai titik awal adalah kontroler 96%, pengisian dan pelepasan baterai masing-masing 94%, serta inverter 92% dengan konsumsi tetap 7 W selama memasok beban. Perhitungan memakai batas pengisian dan pelepasan baterai 150 W pada bus DC serta batas inverter 200 W AC. Pompa mengonsumsi 100 W selama beroperasi, dengan laju virtual tetap 5 L/menit.
- Lampu saja memerlukan 23,3 W di bus DC atau sekitar 24,8 Wh dari baterai setiap jam tanpa produksi. Lampu dan pompa bersama memerlukan 132 W di bus DC. Pada 8,2 m/s, generator menghasilkan sekitar 161,7 W dan kontroler memasok sekitar 155,2 W ke bus DC sebelum pembatasan.
- Dengan profil ini, ketiga skenario mencapai 400 Wh sebelum proteksi pukul 14.00 dan memasuki malam dengan sekitar 386,3 Wh. Angka 10% pada akhir padam adalah batas pelepasan 40 Wh.

| Skenario | Air pada pukul 06.00 | Lampu sampai pagi | Sisa baterai | Hasil misi |
|---|---|---|---|---|
| Pompa siang, 11.00–13.00 | 600 L | Menyala sepanjang misi | 88,8 Wh atau 22,2% | Berhasil |
| Pompa malam, 20.00–22.00 | 600 L | Padam sekitar 22.38 selama 7 jam 22 menit | 40 Wh atau 10% | Gagal karena lampu padam |
| Pompa mati sepanjang misi | 0 L | Menyala sepanjang misi | 88,8 Wh atau 22,2% | Gagal karena tangki kosong |

Pada uji batas bawah dengan angin siang 8,0 m/s selama empat jam, pompa siang tetap menghasilkan 600 L dan lampu tetap menyala. Baterai tersisa 57,4 Wh atau 14,3% pada pagi hari, sekitar 17,4 Wh di atas batas pelepasan. Angin siang 8,2 m/s memberi cadangan sekitar 48,8 Wh di atas batas tersebut.

Hasil ini berasal dari neraca energi per periode angin. Gunakan angka dan waktu padam ini sebagai acuan pengujian model lima menit, termasuk penanganan saat baterai mencapai batas pelepasan di tengah langkah.

## Kontrol dan tampilan

- [x] Tampilkan tombol **Nyalakan pompa**, **Matikan pompa**, **Jeda**, dan **Lanjutkan**. Saat misi dijeda, perubahan pilihan pompa tidak menggeser jam, isi tangki, atau energi baterai.
- [x] Jelaskan alasan pompa berhenti karena daya terbatas. Pemain dapat menyalakan kembali pompa saat daya cukup.
- [x] Tampilkan petunjuk sesuai kondisi, misalnya **Angin cukup untuk menjalankan pompa**, **Turbin berhenti karena angin kuat**, dan **Pompa sedang memakai cadangan baterai**.
- [x] Tampilkan kecepatan angin, daya turbin, sisa baterai, dan isi tangki pada panel utama. Letakkan status lampu dan pompa di dekat kontrol.
- [x] Buat diorama 3D ringan yang memperlihatkan rotor, pos, dan tangki. Sediakan meter detail saat komponen dipilih.
- [x] Pastikan kontrol dan meter dapat digunakan pada desktop dan HP, termasuk saat memakai tampilan 2D.
- [x] Tampilkan hasil percobaan dan jadwal pembanding berdampingan, dengan durasi lampu padam, volume air, dan persentase baterai pada akhir misi.

## Rancangan layar desktop dan HP

### 1. Layar siap mulai

- Judul **Wind Lab · Pos Pesisir** diikuti satu instruksi singkat. **Jaga lampu tetap menyala dan isi tangki 600 L sebelum pukul 06.00 besok.**
- Jam menunjukkan **Hari 1 · 06.00**. Empat indikator menunjukkan **Angin 2,0 m/s**, **Daya turbin 0 W**, **Baterai 55%**, dan **Tangki 0 dari 600 L**. Status lampu **Menyala** dan pompa **Mati** berada di panel misi.
- **Mulai misi** menjadi tombol utama. Jam dan tombol pompa mulai aktif setelah pemain menekannya.
- Diorama menampilkan satu pos di tepi pantai, lampu penanda, tangki, dan turbin sumbu vertikal dengan bilah melengkung. Gunakan biru laut untuk lingkungan, biru muda untuk air, dan cahaya hangat untuk lampu. Teks status mendampingi warna.

### 2. Layar saat misi berjalan

| Bagian | Desktop | HP potret |
|---|---|---|
| Jam dan indikator | Jam di kanan judul, empat indikator dalam satu baris. | Jam di dekat judul, empat indikator dalam kisi 2 × 2. |
| Diorama dan kontrol | Diorama di kiri. Panel misi dan meter komponen di kanan, dengan **Jeda** dan tombol pompa tetap pada posisi yang mudah dicapai. | Panel misi di atas diorama. Saat panel tergulir keluar layar, tampilkan **Jeda** atau **Lanjutkan** dan tombol pompa dalam bilah ringkas di bawah. |
| Pemeriksaan komponen | Klik diorama atau pilih nama komponen untuk memperbarui meter di sebelah kanan. | Ketuk diorama atau pilih nama komponen dari daftar untuk membuka detail di bawah diorama. Bilah kontrol tetap dapat dijangkau. |
| Riwayat | Riwayat angin dan baterai berada di bawah diorama, dengan penanda proteksi dan padam. | Riwayat bisa dibuka di bawah detail komponen. Sertakan jam kejadian agar mudah dicocokkan dengan hasil. |

- **Daya turbin** menampilkan daya generator yang tersedia pada angin saat itu. Detail kontroler memperlihatkan daya yang benar-benar masuk ke bus DC agar pembatasan saat baterai penuh mudah dipahami. Petunjuk pompa memakai daya yang dapat disalurkan jika beban pompa ditambahkan.
- Putaran turbin, cahaya lampu, dan tinggi air mengikuti status simulasi. Animasi air mengikuti volume yang benar-benar masuk ke tangki. Sediakan tampilan 2D dengan indikator, detail, dan kontrol yang sama.

### 3. Respons kontrol pompa dan turbin

| Kondisi | Status dan tindakan pemain |
|---|---|
| Angin cukup untuk kedua beban | Pesan **Angin cukup untuk menjalankan pompa** memberi petunjuk. Pemain memilih **Nyalakan pompa**. |
| Pompa berjalan | Tampilkan **Mengisi tangki** dan progres dalam liter. Tombol berubah menjadi **Matikan pompa**. |
| Pompa menarik energi dari baterai | Tampilkan **Pompa sedang memakai cadangan baterai**. Pemain dapat meneruskan pengisian atau mematikan pompa. |
| Daya kurang untuk kedua beban | Pompa berhenti dulu dan panel menampilkan **Pompa tertahan · daya kurang**. Pemain dapat menyalakan kembali pompa ketika daya cukup. |
| Tangki mencapai target | Pompa berhenti otomatis dan menampilkan **Tangki penuh · 600 L**. Misi tetap berjalan untuk menguji pasokan lampu sampai pagi. |
| Misi dijeda | Jeda membekukan jam, pengisian tangki, perubahan baterai, dan pencatatan durasi padam. Perubahan pilihan pompa ditampilkan sebagai tindakan yang berlaku saat **Lanjutkan** ditekan. |
| Proteksi turbin aktif | Tampilkan **Turbin berhenti karena angin kuat** dengan daya turbin **0 W**. Status berubah kembali saat turbin pulih. |
| Lampu padam | Tampilkan status **Lampu padam**, jam pertama padam, dan durasi. Jam misi terus berjalan sampai pukul 06.00 besok. |

Tampilkan satu pesan utama di panel agar aksi tetap mudah dipahami. Jika beberapa kondisi terjadi bersamaan, dahulukan lampu padam, lalu pompa tertahan, proteksi turbin, dan saran penggunaan. Status lampu, pompa, dan turbin tetap terbaca di bagiannya masing-masing.

### 4. Layar hasil pukul 06.00

- Bawa perhatian pemain ke **Hasil misi** saat jam mencapai **Hari 2 · 06.00**. Tampilkan **Berhasil** jika kedua target tercapai. Pada kegagalan, sebutkan target yang terlewat, yaitu jam dan durasi lampu padam, volume tangki yang belum tercapai, atau keduanya.
- Desktop menampilkan tabel dengan kolom **Percobaanmu** dan **Jadwal malam (20.00–22.00)**. Di HP, tampilkan satu blok per metrik dengan kedua nilai bersebelahan. Urutkan metrik dari durasi lampu padam, isi tangki, lalu sisa baterai.
- Contoh percobaan dari hasil kalibrasi adalah **lampu menyala 24 jam**, **600 dari 600 L**, dan **88,8 Wh atau 22,2%**. Jadwal malam menghasilkan **7 jam 22 menit padam**, **600 dari 600 L**, dan **40 Wh atau 10%**.
- Tombol **Coba lagi** mengembalikan misi ke kondisi awal. Riwayat angin, baterai, dan kejadian bisa dibaca dari hasil. Bilah kontrol HP hanya tampil selama misi aktif.

### Pemeriksaan tata letak

- [x] Periksa kontrol utama di desktop dan di HP selebar 320 serta 390 piksel. Target area sentuh tombol minimal 44 piksel.
- [x] Saat pengguna menggulir di HP, pastikan bilah kontrol tetap bisa dipakai dan tidak menutupi metrik, pesan, atau tombol pada layar hasil.
- [x] Uji pesan proteksi, pompa otomatis berhenti, dan lampu padam saat misi berjalan. Pastikan tombol utama tetap mudah dijangkau ketika isi pesan berubah.
- [x] Pastikan dialog atau panel komponen bisa dipilih lewat papan ketik. Gunakan label teks selain warna untuk semua status penting.

## Urutan pengerjaan dan kriteria lulus

### 1. Kalibrasi model

- [x] Uji respons turbin pada angin lemah, produksi nominal, proteksi, dan pemulihan.
- [x] Uji neraca energi, prioritas lampu saat daya kurang, dan pengisian air hanya selama pompa beroperasi.
- [x] Pastikan strategi yang memanfaatkan angin cukup bisa mengisi tangki sambil menjaga lampu menyala sampai pagi.
- [x] Pastikan jadwal malam menghasilkan cadangan baterai lebih kecil atau memicu padam.

### 2. Uji satu misi lengkap

- [x] Uji percobaan dengan pompa dijalankan saat angin cukup.
- [x] Uji percobaan dengan pompa dijalankan saat malam.
- [x] Uji percobaan dengan pompa dibiarkan mati.
- [x] Pastikan hasil ketiga skenario bisa dijelaskan dari meter dan catatan misi, serta dapat diulang dengan kondisi awal yang sama.
- [x] Verifikasi kontrol, keterbacaan meter, dan layar hasil pada desktop serta HP.

### 3. Siapkan panduan dan akses

- [x] Siapkan tutorial bergambar dari kondisi awal, penggunaan pompa, dan proteksi turbin sampai membaca hasil.
- [x] Tautkan Wind Lab dan panduannya dari beranda.

## Hasil verifikasi

- Percobaan desktop dengan pompa siang mencapai 600 L. Lampu menyala selama 24 jam dan baterai tersisa 22,2%.
- Percobaan HP 320 piksel dengan pompa dinyalakan pukul 21.30 mengisi sekitar 550 L. Pompa tertahan saat daya berkurang dan lampu padam mulai pukul 23.24. Hasil tampil pada pukul 06.00.
- Percobaan desktop dengan pompa mati sampai pagi berakhir dengan lampu menyala 24 jam, baterai 22,2%, dan tangki 0 L.
- Pada lebar 320 dan 390 piksel, semua elemen halaman dapat dibaca tanpa gulir horizontal. Kontrol cepat, pilihan komponen lewat papan ketik, tampilan 2D, serta pembesar gambar tutorial diperiksa di browser.
- Uji model lima menit cocok dengan angka kalibrasi pada ketiga jadwal, termasuk jadwal pembanding tetap pukul 20.00–22.00.

## Fase berikutnya

- [ ] Eksperimen membandingkan lokasi terbuka dengan lokasi dekat penghalang.
- [ ] Skenario hibrida angin–surya.

## Referensi

- [Checklist Solar Lab](SOLAR_LAB_CHECKLIST.md)
- [Kurva daya dan proteksi turbin, U.S. Department of Energy](https://www.energy.gov/cmei/wind/articles/how-do-wind-turbines-survive-severe-weather-and-storms)
