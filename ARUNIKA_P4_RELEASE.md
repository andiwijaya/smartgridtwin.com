# Rilis SmartGridTwin · Arunika P3.1, P4A, P4B, P4C dan P4H

**12 Desember 2026 WIB · 150/150 butir terverifikasi · 7/7 suite produksi lulus**

[Buka beranda](https://smartgridtwin.com/) · [Studi gabungan](https://smartgridtwin.com/workspace/usulan/#gabungan) · [Pemulihan Kota](https://smartgridtwin.com/workspace/usulan/#C-F1-15) · [Validation Lab](https://smartgridtwin.com/workspace/usulan/#lab) · [Laporan](https://smartgridtwin.com/workspace/usulan/#laporan) · [Metodologi](https://smartgridtwin.com/metodologi/)

## Apa yang berubah

Beranda menampilkan gangguan pada diagram satu garis Arunika. Pengguna dapat memilih desain A–D, gangguan F1 atau T1 dan waktu tunda. Studi yang dibuka meneruskan pilihan tersebut. Pencarian, studi kasus dan lab pembelajaran tetap tersedia.

Di ruang kerja, pengguna bisa menyusun satu usulan berisi beban, PLTS dan kendaraan listrik, menguji normal dan kehilangan satu komponen (N-1), membandingkan alternatif pemulihan, meninjau kualitas data, lalu melacak temuan sampai uji ulang. Keputusan, histori dan bukti yang berlaku pada saat studi disimpan ikut masuk dalam laporan 13 bagian. HTML bisa dibaca luring dan dicetak. JSON serta CSV merujuk ID dan hash yang sama. Menjalankan ulang studi membuat ID baru.

## Angka kontrol yang menentukan keputusan

| Uji pada data sintetis | Hasil yang diamati dan maknanya |
|---|---|
| P3.1 · Target beban B | 3,4 MW mencapai 100,05844% dan gagal pada langkah 0,3 maupun 0,1 MW. Target yang jatuh di antara dua titik tetap dihitung. Pada 3,3 MW hasilnya 99,77544% dan lulus. |
| P3.1 · Konsistensi usulan | Arah Q disimpan per mode. Salinan jaringan saja meminta 34 MW, salinan lengkap 37,3 MW. Profil tanpa paparan tidak memberi kapasitas positif. Pengisi 7 kW menyisakan defisit 60 kWh, sedangkan 22 kW mengirim 88 kWh. |
| P4A · Kapasitas pada kondisi normal | B diuji terpisah sampai 3,3 MW beban, 33 MW AC PLTS atau 168 EV. Dengan tambahan beban 3,3 MW, dari 181 pilihan jumlah EV hanya sampai 3 yang lulus. EV keempat menghasilkan 100,00106% sebelum pembulatan. |
| P4A · Perbaikan untuk 168 EV dan beban tambahan | Tiga pembatas adalah F-PABRIK, F1 dan T1. Puncak 112,91454%. PLTS 1 MW menghasilkan 4 MWh tanpa menghilangkan puncak. Penguatan F-PABRIK saja masih 109,30733%. Sesudah ketiganya diperkuat, normal lulus pada 94,09545%. Kehilangan F-KOTA masih memberi 40 MWh energi tak terlayani. |
| P4B · 1.068 gangguan A/B/C | Per desain ada 356 kasus, 34 memenuhi dan 322 melanggar. Dari B ke C, energi tak terlayani berkurang pada 267 pasangan dan tetap pada 89. Maksimum energi total dan maksimum kritis memiliki tautan kasus dan jumlah seri tersendiri. |
| P4C · Pengukuran dan temuan | Lima kanal P, Q, V, I dan status. Contoh sintetis menemukan faktor beban 1,05 dari 64 interval latihan dan memisahkan 32 interval evaluasi. Data tidak lengkap menahan keputusan. Perubahan bukti setelah penutupan memicu peninjauan ulang. Lulus pada kondisi normal tetap menyisakan temuan N-1. |

### Gangguan F1 pukul 17.00–19.00 WIB

Energi tak terlayani (ENS) dilaporkan dalam MWh. Kolom kritis adalah bagian dari total.

| Alternatif | ENS total | ENS kritis | Keputusan untuk gangguan |
|---|---:|---:|---|
| B | 68 | 40 | FAIL |
| C · tunda 15 menit | 33 | 5 | FAIL |
| D | 20,75 | 5 | FAIL |
| E | 8,5 | 5 | FAIL |
| F | 3,5 | 0 | FAIL |

Pada C, pemulihan seketika memberi 28/0 MWh, jeda 90 detik memberi 28,5/0,5 MWh dan kehilangan pasokan kembali memberi 43/15 MWh. Pada F, baterai yang dimulai dengan cadangan energi lebih kecil masih menyisakan 4,05 MWh kritis. Aplikasi menampilkan kegagalan ini agar risiko tersisa dapat ditinjau.

## Identitas dan pengujian rilis

| Bukti | Hasil |
|---|---|
| Domain | [smartgridtwin.com](https://smartgridtwin.com/) dan [manifest publik](https://smartgridtwin.com/release.json) |
| Cloudflare Pages | `smartgridtwin-com` · `main` · [9670ea11-10e9-4401-9e12-e37e86a34941](https://9670ea11.smartgridtwin-com.pages.dev/) · unggahan selesai 16.51.39 WIB |
| Commit aplikasi teruji | `2bb08c009f31feb75870dc32c3ff69baaef0e066` · common-engine 0.3.0 · radial-balanced/1.0.0 · arunika-integrated/1.0.0 |
| Rilis sebelumnya | `4faaefff81e1139a82e00999b0c497d1e89f1694` · target pemulihan `826c63aa-0c71-4f65-acb4-130713ed85a4` diverifikasi sebelum unggah. Pemulihan produksi tidak diperlukan. |
| Build dari commit aplikasi | 119 berkas · 8.548.847 byte · manifest sebelum dan sesudah uji identik. Pada kedua host, setiap byte dari 23 aset kunci dibandingkan dengan kandidat sebelum dan sesudah smoke. |
| Kandidat | 76/76 tes unit. Delapan suite browser, termasuk analitik lokal. 149 unduhan P3 dan P4 diperiksa. Tujuh arsip historis serta empat paket terpartisi diuji. |
| Produksi | 7/7 suite melalui HTTPS pada 12 Desember, 16.52.48–17.03.33 WIB. 97 unduhan P3 dan P4 diperiksa. SHA sama sebelum dan sesudah pengujian. |
| Suite produksi | `engineering`, `workspace`, `review`, `browser`, `arunika-p3`, `home`, `arunika-p4`. Lima bagian P4 mencakup integritas keputusan, usulan gabungan, pemulihan, bukti dan beranda. |
| Progres kumulatif | 122 sebelum publikasi, 130 setelah verifikasi domain, lalu 150 setelah uji produksi dan pemeriksaan arsip. 210 berkas unik dirujuk indeks. |
| Acuan | OpenDSSDirect.py 0.9.4. Sepuluh kondisi P/Q dan EV, satu aliran balik, tiga kondisi pulau cadangan serta empat acuan terdahulu. |
| Tampilan | 360, 390, 768 dan 1360 px. Keyboard, sentuh, pembesaran CSS 200%, gambar setelah gulir, pemuatan ulang dan navigasi. Cetak A4 lanskap diuji. Pemeriksaan visual kandidat mencakup halaman 1, 2, 6, 11 dan 13–15. |

### Cara memeriksa bukti

[Rencana](ARUNIKA_P4_IMPLEMENTATION_PLAN.md) · [Checklist 150 butir](ARUNIKA_P4_CHECKLIST.md) · [Prosedur Goal](ARUNIKA_P4_GOAL.md)

Bukti mentah tersimpan lokal di `qa/arunika-p4/run01/`. Buka `evidence-index.json` untuk menemukan syarat, observasi, waktu, lokasi dan hash per ID. Ringkasan dan contoh laporan ada di `production/2bb08c009f31feb75870dc32c3ff69baaef0e066/01/`, masing-masing di `release-summary.json` dan `arunika-p4/report.pdf`. Direktori bukti tidak ikut diterbitkan ke situs.

Arsip terpilih `Arunika-P4-2bb08c00-evidence.zip` memuat 105 berkas bukti dan daftar checksum internal. Seluruh entri dibaca ulang dan dicocokkan. SHA-256 arsip adalah `f868c20f41e55eb1e55f5e053b4b72cf28afbd997c0761509f45db7e2d8c4360`.

Untuk contoh bersih dari halaman laporan publik, buka `contoh/Contoh-Arunika-P4.pdf` di direktori bukti. Dokumen 14 halaman tersebut menunjukkan desain C, termasuk ENS 33 MWh dan 5 MWh kritis. HTML, CSV dan JSON dari sesi yang sama tersedia bersama PDF. Dalam arsip pengujian, berkas laporan 15 halaman memuat penanda keamanan sintetis untuk memeriksa perlakuan teks khusus dan privasi.

Dengan artefak kandidat dan direktori bukti yang tersimpan, periksa kembali semua butir dari akar repositori.

```powershell
node tools/verify-arunika-p4.mjs index qa/arunika-p4/run01 2bb08c009f31feb75870dc32c3ff69baaef0e066 --closed
```

## Batas penggunaan dan keputusan teknis

- Model radial seimbang 20 kV memakai satu hari sintetis dengan 96 interval 15 menit waktu WIB. Hasil cocok untuk penyaringan perencanaan pada asumsi yang diuji. Validasi lapangan, persetujuan operasi dan sertifikasi memerlukan data serta penilaian terpisah.
- Indikator tahunan memerlukan bobot kejadian dan data pelanggan. Hasil dari contoh berbobot tetap diberi label sintetis. Ketiadaan data yang diwajibkan menahan keputusan.
- Pengujian browser memakai profil Chrome sementara. Pada uji dingin lokal 360 px, transfer awal naik dari 25.080 menjadi 33.467 byte. Beranda memuat ringkasan kasus dan tampilan baru tanpa memuat mesin simulasi berat atau 3D pada awal kunjungan.
- Registry privat mengembalikan E401 saat pemeriksaan metadata. Instalasi yang tersedia sesuai lockfile dan versi engine sudah diverifikasi. Tidak ada instalasi ulang. Reproduksi dari mesin kosong membutuhkan akses paket privat.
- Aplikasi diintegrasikan dengan fast-forward, lalu hasil build teruji diunggah sekali melalui Wrangler 4.173.1. Commit penutupan memuat checklist dan laporan ini saja. Identitas aplikasi dapat dibaca pada manifest publik.
