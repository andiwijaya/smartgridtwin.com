# Goal Arunika · Eksekusi otonom sampai smoke produksi

Status **siap digunakan pada permintaan eksekusi berikutnya**. Dokumen ini tidak mengaktifkan Goal atau memublikasikan aplikasi. Rujukan wajib adalah [rencana implementasi](ARUNIKA_P3_IMPLEMENTATION_PLAN.md) dan [90 butir checklist](ARUNIKA_P3_CHECKLIST.md).

## Prompt siap salin

> Buat dan jalankan Goal Arunika di `C:\SmartGridTwin` untuk mengimplementasikan seluruh `ARUNIKA_P3_IMPLEMENTATION_PLAN.md`, `ARUNIKA_P3_CHECKLIST.md` dan runbook `ARUNIKA_P3_GOAL.md`. Kerjakan P2.1 integritas keputusan, P3A pemulihan, P3B screening seluruh waktu, P3C kapasitas beban/PLTS/EV dan pencarian desain, serta beranda engineering. Laksanakan full autonomous tanpa meminta persetujuan rutin sampai integrasi main, deploy Cloudflare Pages smartgridtwin-com ke https://smartgridtwin.com dan seluruh smoke produksi lulus pada SHA aplikasi yang diuji. Ambil keputusan teknis dalam lingkup, lindungi data dan pekerjaan lain, gunakan data sintetis, perbaiki kegagalan, pulihkan deployment sehat jika ada regresi, lalu deploy ulang dan verifikasi. Jangan melemahkan kriteria, menghilangkan tes atau menyatakan selesai saat masih ada butir tanpa bukti. Catat bukti per ID, lanjutkan dari checkpoint bila terputus dan tutup Goal setelah 90/90 terverifikasi. Laporkan hasil dalam bahasa Indonesia, SHA aplikasi, ID deployment, waktu WIB, angka kontrol, bukti dan keterbatasan model.

## 1. Mulai dan lanjutkan

1. Periksa Goal aktif agar tidak menduplikasi pekerjaan. Baca aturan repo, ketiga dokumen ini, [README](README.md), [checklist P2](ARUNIKA_P2_CHECKLIST.md) dan riwayat rilis yang berlaku. Periksa ulang akses Git, GitHub Packages dan Pages secara aman. Jangan cetak token, isi file autentikasi atau profil browser pengguna.
2. Jalankan `git status --short --branch`, `git fetch origin main`, `git rev-parse HEAD`, `git rev-parse origin/main` dan tinjau selisih. Pertahankan dokumen plan lokal walau belum dilacak Git. Mulai dari main mutakhir dengan branch `codex/arunika-p3` atau nama unik sejenis. Gunakan kembali branch pekerjaan yang sesuai jika melanjutkan. Bawa ketiga dokumen ke branch tersebut. Lindungi perubahan pengguna, hindari reset/force push dan staging massal. Jangan menyertakan pekerjaan di luar lingkup.
3. Periksa versi Node sesuai package.json (saat disusun ≥22.12.0), npm, lockfile dan paket privat Common Engine. Gunakan instalasi terkunci yang valid atau `npm ci` dengan akses registry yang tersedia. Pastikan akses sebelum mengganti instalasi yang bekerja. Periksa Playwright, Chromium, Wrangler dan identitas project dengan CLI yang tersedia. Periksa perintah aktual melalui bantuan CLI dan aturan repo saat eksekusi.
4. Buat direktori `qa/arunika-p3/<run-id>/` dengan run-id unik dan subdirektori mengikuti tabel checklist. Simpan percobaan kandidat dan produksi menurut SHA serta nomor percobaan, tanpa menimpa log gagal. Folder qa diabaikan Git dan harus di luar dist. Gunakan fixture hasil baseline atau buat ulang dari versi historis bila hilang.
5. Simpan `evidence-index.json` dan checkpoint setelah tiap fase. Isi ID, fase, status, nilai harapan/aktual, input dan hash, perintah, exit code, waktu WIB, SHA aplikasi, versi, origin, browser, lokasi bukti dan hasil ulang. Pada fase yang belum punya commit catat SHA induk dan hash perubahan, kemudian ikat verifikasi ke kandidat final. Catat fase berikut, status deploy, ID sehat dan hal yang belum selesai. Saat melanjutkan, verifikasi file bukti, Git dan domain kembali. Buka ulang hanya butir yang terdampak perubahan. Jangan menggandakan deploy.
6. Ikuti urutan 0 → I → A → B → C → H → Q → R → S. Pecah menjadi commit logis. Cek aturan otomatis Git/Pages sebelum push agar tidak ada publikasi prematur. Bila dokumen sumber di branch kerja hanya lokal, jaga salinan dalam pekerjaan Goal dan sertakan dalam riwayat implementasi. Lampirkan bukti aktual hanya setelah pengujian.

## 2. Verifikasi lokal dan kandidat

Gunakan PowerShell dari root repo. Cek exit code tiap perintah native dan hentikan tahap yang bergantung jika ada kegagalan. Simpan stdout/stderr yang telah dibersihkan dari rahasia. Saat baseline pakai perintah yang sudah ada. Dua script terakhir di bawah wajib dibuat pada implementasi, didaftarkan di package.json dan dijelaskan di README. Pastikan semua tes membaca artefak dari SHA yang sama. Contoh perintah berikut dijalankan bertahap sesuai konteks.

```powershell
$sha = (git rev-parse HEAD).Trim()
$env:SMARTGRID_RELEASE_SHA = $sha
npm test
npm run build
Get-Content -Raw -LiteralPath dist/release.json
```

Verifikasi SHA lengkap 40 karakter dan versi engine. Gunakan commit bersih untuk kandidat. Inventaris semua file dist berdasarkan path relatif, byte dan SHA-256 sebelum dan sesudah tes. Simpan salinan artefak yang tidak dibangun ulang selama tes. Sertakan HTML, bundel, worker, stylesheet, manifest, sitemap dan aset penting. Jangan menjalankan dua build pada direktori yang sama. Build repo membuat ulang dist.

- Atur `SMARTGRID_QA_PLAYWRIGHT` ke modul terpasang dan `SMARTGRID_QA_CHROMIUM` ke executable bila perlu. Tetapkan `SMARTGRID_P2_P1_FIXTURE` ke JSON P1 asli dari fase 0. Bila menambah variabel untuk fixture P2, dokumentasikan di README. Gunakan profil sementara bersih untuk setiap pengujian.
- Jalankan `npm run qa` di proses terpisah dengan `SMARTGRID_QA_PORT` pada port loopback kosong yang didukung harness. Catat PID milik Goal. Tunggu hingga `/release.json` di preview sesuai. Jangan mengganggu proses pengguna. Hentikan hanya server yang dibuat Goal saat selesai.
- Untuk preview set `SMARTGRID_ENGINEERING_URL` dan `SMARTGRID_QA_URL` ke origin preview, kosongkan `SMARTGRID_SMOKE_URL`. Set `SMARTGRID_QA_EVIDENCE` ke direktori berbeda tiap suite. Jalankan lengkap dan periksa laporan satu per satu.

```powershell
npm run test:engineering
npm run test:workspace
npm run test:review
npm run test:analytics
npm run test:browser
npm run test:arunika-p3
npm run test:home
```

`test:analytics` memakai salinan lokal serta tag simulasi. Implementasikan `--smoke` pada dua suite baru untuk layar dan hasil produksi yang diminta S. Jangan gunakan mock respons aplikasi atau injeksi jawaban solver sebagai bukti publik. Mode berkendala sintetis pada unit dan preview tetap terpisah. Ukur stress maksimum di QA kandidat, gunakan fixture Arunika standar saat smoke publik.

Simpan bukti angka dari fixture I/A/B/C, paket reviewer, checksum, CSV, hasil unit, kontrol negatif dan koreksi, tampilan responsif, waktu, memori, privasi, log serta daftar rute. Periksa ulang isi dan perubahan Git. Semua butir 0 sampai Q wajib terbukti sebelum publikasi.

## 3. Integrasi dan deploy

1. Gunakan jalur integrasi resmi yang tersedia untuk repo. Periksa aturan branch dan apakah Pages dipicu otomatis. Rilis P2 memakai upload artefak teruji. Gunakan penanda skip build hanya jika sesuai jalur repo dan tidak menonaktifkan pemeriksaan wajib. Jangan bypass proteksi branch. Jika PR diperlukan ikuti alurnya sampai main terintegrasi dengan izin yang tersedia.
2. Setelah fetch ulang, verifikasi SHA aplikasi hasil integrasi di `origin/main` sama dengan kandidat dan input build bersih. Bila merge/rebase menghasilkan SHA baru, buat ulang kandidat dari hasil integrasi, jalankan kembali Q dan cek manifest. Bila pihak lain memperbarui main, rekonsiliasi secara aman. Jangan menimpa versi baru dengan kandidat lama.
3. Catat kembali ID dan URL deployment produksi sehat tepat sebelum publikasi, hasil dari https://smartgridtwin.com/release.json serta mekanisme rollback yang berlaku untuk akun tersebut. Periksa status deployment aktif dan hubungan domain dengan project. Jangan gunakan ID P2 historis tanpa pengecekan. Jika push main memicu publikasi otomatis, lakukan persiapan pemulihan sebelum push dan verifikasi hasilnya. Hindari dua deployment untuk satu kandidat.
4. Untuk jalur upload manual yang telah dikonfirmasi, jalankan Wrangler yang tersedia dari direktori kandidat berisi dist yang telah diverifikasi. Variabel `$sha` harus menunjuk SHA aplikasi yang diuji.

```powershell
wrangler pages deploy dist --project-name smartgridtwin-com --branch main --commit-hash $sha
```

5. Rekam receipt, ID, status, URL deployment dan waktu WIB. Jika timeout atau status tidak jelas, cek daftar deployment dan status SHA sebelum retry. Tunggu propagasi memakai percobaan bertahap. Bandingkan URL deployment dan domain kanonik dengan dan tanpa cache. Periksa HTTPS, tipe respons, commit dan engine di `/release.json` serta hash file representatif.
6. Cocokkan halaman beranda, workspace, editor, studi dan metodologi serta JS, worker, CSS dan aset terkait. Simpan checksum mentah. Bila HTML berbeda hanya karena injeksi beacon Cloudflare yang dikenal, simpan diff dan bukti normalisasi spesifik. Jangan mengabaikan perubahan lain. SHA manifest yang cocok sendirian belum cukup.

## 4. Smoke domain publik dan pemulihan

Gunakan browser bersih lewat HTTPS dari https://smartgridtwin.com. Tutup server preview milik Goal atau pastikan tidak dipakai. Tetapkan kembali folder bukti tiap suite di bawah production. Jalankan butir S.01–S.10. Perintah produksi memakai variabel jaringan yang benar untuk suite lama dan mode smoke yang harus ditambahkan untuk suite baru.

```powershell
$env:SMARTGRID_ENGINEERING_URL = 'https://smartgridtwin.com'
$env:SMARTGRID_SMOKE_URL = 'https://smartgridtwin.com'
Remove-Item Env:SMARTGRID_QA_URL -ErrorAction SilentlyContinue
npm run test:engineering
npm run test:workspace
npm run test:review
npm run test:browser
npm run test:arunika-p3 -- --smoke
npm run test:home -- --smoke
```

Pastikan laporan menyebut transport jaringan dan origin nyata. Arahkan pemeriksaan analitik publik pada kebocoran dan tujuan tautan tanpa menciptakan event produksi palsu. Gunakan dua profil untuk ekspor dan impor. Verifikasi ulang SHA pada akhir smoke. Periksa keputusan negatif yang diharapkan selain kasus positif.

| Keadaan | Respons Goal |
| --- | --- |
| Tes gagal sebelum rilis | Simpan reproduksi, perbaiki penyebab dan uji ulang pada kandidat bersih. Jangan lanjutkan upload saat Q gagal |
| Domain menyajikan versi berbeda | Periksa ID, rute, header cache, domain deployment dan propagasi. Ulangi bertahap. Jangan klaim sukses atau langsung melakukan upload ganda |
| Harness gagal sementara aplikasi sehat | Buktikan dengan cek independen dari jaringan, perbaiki harness dan ulangi semua pemeriksaan terdampak |
| Rilis baru memicu keputusan salah, kebocoran data, proyek valid rusak atau rute kritis gagal | Pastikan versi bermasalah masih deployment aktif milik Goal. Segera kembalikan produksi ke deployment sehat tercatat melalui mekanisme Pages yang terverifikasi. Konfirmasi SHA lama, halaman dan pembukaan proyek asli. Jangan menghapus data lokal. Diagnosis, perbaiki, bangun ulang lalu ulangi Q/R/S sampai lulus |
| Ada rilis baru pihak lain | Jangan rollback atau menimpa rilis tersebut. Periksa perubahan dan integrasikan kembali dengan aman |
| Akses benar-benar terblokir | Coba jalur resmi lain yang telah diizinkan, selesaikan pekerjaan independen dan simpan checkpoint. Laporkan hambatan spesifik, bukti dan langkah tersisa. Jangan menandai Goal selesai |

Otonomi meliputi keputusan implementasi rutin, pengujian, integrasi, deployment, retry aman dan pemulihan untuk project ini. Tetap patuhi izin platform dan lindungi kredensial. Hindari tindakan di luar lingkup seperti perubahan DNS, akun, billing atau pengaturan keamanan.

## 5. Bukti penutupan

- Buat validator checklist dalam implementasi. Cocokkan ID unik dengan indeks, eksistensi bukti, SHA, hasil dan percobaan akhir. Cegah status lulus dari log kosong, tes dilewati atau bukti kandidat yang diklaim sebagai produksi. S.10 ditutup setelah ringkasan tersedia. Validasi kembali 90/90 sebelum menyelesaikan Goal.
- Tulis `production/<sha>/<attempt>/release-summary.json` dengan domain, URL/ID deployment, commit aplikasi publik, commit dokumentasi bila ada, versi engine/solver/evaluator/skema, waktu WIB, status akhir, jumlah kasus, angka kontrol, checksum, target pemulihan, tindakan rollback atau alasan tidak diperlukan, serta daftar bukti yang bisa dibuka. Simpan hash arsip bukti dan lokasi lokal. Pastikan laporan yang masuk Git tidak mengandung data sensitif.
- Jika ada commit dokumentasi sesudah rilis, gunakan jalur dokumentasi repo tanpa memicu deploy ulang yang tidak diperlukan. Verifikasi bahwa aplikasi publik tetap versi teruji. Bila SHA publik berubah, verifikasi ulang kandidat dan smoke yang sesuai.
- Jawaban akhir untuk pemilik proyek memuat fitur yang aktif, tautan publik, bukti aktual, jumlah butir, status pengujian, keterbatasan serta perbedaan apa pun dari rencana. Status selesai mensyaratkan versi baru aktif dan smoke lulus. Rollback sehat saja belum memenuhi Goal.
