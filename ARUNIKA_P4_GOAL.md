# Arunika P3.1 dan P4 · Runbook Goal sampai produksi

**Siap untuk permintaan eksekusi berikutnya.** Dokumen ini tidak memulai Goal. Baca [rencana](ARUNIKA_P4_IMPLEMENTATION_PLAN.md), [checklist](ARUNIKA_P4_CHECKLIST.md) dan [README](README.md) dari root SmartGridTwin. Rencana menentukan perilaku dan angka kontrol. Checklist menentukan bukti yang wajib tersedia. Runbook ini menentukan urutan serta syarat rilis.

## 1. Prompt siap digunakan

> Buat dan jalankan satu Goal di C:\SmartGridTwin untuk implementasi penuh P3.1, P4A, P4B, P4C dan P4H Arunika termasuk upgrade beranda, sesuai ARUNIKA_P4_IMPLEMENTATION_PLAN.md, ARUNIKA_P4_CHECKLIST.md dan ARUNIKA_P4_GOAL.md. Bekerja full autonomous tanpa meminta approval rutin untuk keputusan teknis dalam lingkup, pengujian, integrasi main, deploy Cloudflare Pages smartgridtwin-com ke https://smartgridtwin.com dan pemulihan rilis milik Goal bila perlu. Gunakan data sintetis, jaga proyek lama dan perubahan pengguna, perbaiki seluruh regresi dan lanjutkan dari checkpoint sampai 150/150 butir memiliki bukti valid dan tujuh suite smoke produksi lulus pada SHA aplikasi teruji yang masih aktif. Jangan mengurangi cakupan atau melonggarkan batas untuk mengejar kelulusan. Selesaikan pekerjaan independen saat menemui kendala, gunakan jalur resmi lain yang diizinkan dan jelaskan penghalang nyata bila seluruh jalur habis. Jangan menerbitkan persetujuan lapangan. Laporkan hasil dalam bahasa Indonesia, SHA, deployment ID, waktu WIB, tautan, bukti dan keterbatasan.

### Definisi selesai

- **122/122 pra-rilis** sampai Q. Seluruh kriteria implementasi, regresi dan kandidat pada artefak aplikasi final lulus.
- **130/130 sampai R**. Commit telah terintegrasi ke main. Bukti deploy dan kecocokan artefak domain kanonik tersedia. Lanjutkan ke S.
- **150/150 akhir**. Tujuh suite produksi yang benar-benar berbicara ke domain kanonik lulus, S.01–S.20 lengkap, identitas rilis tetap cocok, arsip terverifikasi dan ringkasan selesai. Uji lokal saja, hasil preview, deployment yang belum terkonfirmasi, rollback sehat, atau jumlah centang saja tidak memenuhi syarat akhir.

## 2. Memulai dan melanjutkan

1. Periksa Goal aktif agar pekerjaan tidak terduplikasi. Baca instruksi repo yang berlaku dan tiga dokumen di atas. Pertahankan rencana walau semula untracked. Mulai dari checkout pengembangan yang memuatnya, pakai branch baru `codex/arunika-p4` atau nama unik setara bila perlu. Lindungi pekerjaan pengguna dan jangan memakai reset, paksa push atau staging menyeluruh.
2. Catat keadaan awal. Ambil main mutakhir, cocokkan lintasan riwayat dan cek perubahan publik sejak audit. Periksa pola PR, pemicu otomatis, versi CLI, akses registry privat, Pages dan prosedur rollback sebelum rilis. Gunakan instalasi terkunci yang valid. Jika perlu instal bersih, cek akses paket privat lebih dahulu dan gunakan npm ci pada checkout terisolasi. Jangan mencetak file autentikasi, token, profil asli atau inventaris akun lain.
3. Gunakan satu ID run dan percobaan bernomor yang baru. Di bawah `qa/arunika-p4/<run>/` simpan `baseline/`, `integrity/`, `planning/`, `restoration/`, `review/`, `home/`, `candidate/<sha>/<attempt>/`, `release/<sha>/<attempt>/`, `production/<sha>/<attempt>/`, `checkpoint.json`, `evidence-index.json` dan ringkasan. Direktori qa lokal berada di luar dist dan Git. Simpan fixture sintetis minimal, validator dan tes yang dibutuhkan checkout baru di repo.
4. Bekukan kondisi awal dan ulangi temuan memakai profil browser sementara. Gunakan build historis terisolasi bila produksi atau main telah berubah. Hindari menjalankan ulang skrip audit lama yang menulis ke direktori asli. Ambil bukti baru dengan nama unik. Jika masalah sudah diperbaiki upstream, tambahkan regresi dan dokumentasikan versi yang diuji.
5. Kerjakan 0 → I → A → B → C → H → Q → R → S. Untuk setiap fase buat tes yang menangkap cacat sebelum koreksi, implementasikan, periksa hasil negatif serta kontrol, simpan bukti dan checkpoint, lalu commit logis dengan diff yang ditinjau. Pada akhir I jangan lanjutkan pengembangan yang bergantung pada keputusan target yang belum benar. Pertahankan jalur kompatibilitas P3 dan semua bukti historis.
6. Setelah interupsi, cocokkan ID run, git status, hash input, hasil terakhir, main dan deployment yang benar-benar aktif. Verifikasi berkas sebelum memakai checkpoint. Lanjutkan dari syarat terawal yang belum terpenuhi. Jika upload mungkin sudah berhasil, periksa receipt dan Pages lebih dulu. Jangan menggandakan deployment. Bila bukti lokal hilang, jalankan ulang pemeriksaan yang dibutuhkan.
7. Ambil keputusan teknis rutin sendiri. Gunakan asumsi sintetis rencana bila belum tersedia data lapangan. Jangan menciptakan bukti nyata, akun atau penandatangan. Otonomi berlaku untuk repo dan project yang dinyatakan. Hormati izin platform, aturan branch dan akses yang tersedia. Jangan mengubah DNS, akun, biaya, aturan keamanan atau aset di luar lingkup.

Contoh pemeriksaan awal PowerShell, jalankan dari root dan periksa exit code setiap perintah native.

```powershell
git status --short --branch
git rev-parse HEAD
git fetch origin main
git rev-parse origin/main
git log -3 --oneline
node --version
npm --version
npm ls --depth=0
wrangler --version
wrangler pages deploy --help
wrangler pages deployment list --project-name smartgridtwin-com
Invoke-RestMethod -Uri 'https://smartgridtwin.com/release.json'
```

Jika nama executable berbeda, gunakan CLI yang sah di lingkungan tersebut dan cek bantuan aktual. Lakukan pemeriksaan identitas akun secara privat. Catat hanya hasil yang disanitasi.

## 3. Kontrak bukti dan alat yang harus dibangun

**Sudah ada saat penyusunan.** npm test, build, qa, test:engineering, test:workspace, test:review, test:browser, test:analytics, test:arunika-p3 dan test:home. `tools/verify-arunika-release.mjs` memeriksa 90 ID P3 dan daftar suite lama. Pertahankan perilakunya untuk rilis historis.

**Wajib dibuat saat Goal berjalan.** Daftarkan `npm run test:arunika-p4` untuk kandidat lengkap dan `npm run test:arunika-p4 -- --smoke` untuk produksi. Boleh pecah menjadi sub-suite I/A/B/C/H. Laporkan seluruh sub-suite beserta hasilnya. Tambahkan `tools/verify-arunika-p4.mjs`, dukungan bukti pada harness lama bila kurang, fixture lintas versi dan dokumentasi reproduksi. Kontrak CLI baru di bawah merupakan target implementasi. Jangan menganggapnya sudah ada pada P3.

| Mode validator P4 | Yang diperiksa |
|---|---|
| `manifest dist <sha>` | SHA penuh, versi, file relatif, ukuran dan SHA-256 semua artefak, berkas yang seharusnya tidak terbit |
| `suites <attemptDir> <sha>` | Delapan suite kandidat dengan laporan nyata dan hasil tes wajib, termasuk analitik lokal. Dengan `--production` periksa tujuh suite publik, HTTPS, origin, mode jaringan, SHA, daftar unduhan dan isi hasil utama |
| `index <runDir> <sha> --through Q` | 122 ID terverifikasi, termasuk pembuktian ulang I–H pada SHA kandidat. Bukti 0 mempertahankan SHA historis tersendiri |
| `index <runDir> <sha> --through R` | 130 ID terverifikasi, termasuk receipt dan hash publik |
| `index <runDir> <sha> --closed` | 150 ID unik, 150 centang, seluruh skenario wajib dan bukti terverifikasi, URL produksi serta deployment sama dengan rilis final |

**Skema bukti minimum.** Satu entri per ID checklist dengan daftar subkasus, fase, ruang lingkup, status, expected, actual, alasan, waktu UTC dan WIB, perintah atau langkah UI, exitCode, run, attempt, commit aplikasi SHA penuh, commit pengujian bila beda, versi solver/evaluator/skema, origin, transport, browser, hash fixture, deployment ID bila relevan dan daftar file berupa path relatif, ukuran serta SHA-256. Bedakan SHA baseline dari SHA kandidat dan SHA publik. Simpan histori gagal, pembatalan dan koreksi. Tulis checkpoint secara atomik dengan ID berikutnya, hambatan, perubahan yang belum di-commit, hash artefak dan deployment pemulihan.

- Satu log boleh mendukung beberapa ID jika setiap ID memiliki penunjuk ke asersi dan hasil spesifik. Jangan isi actual dengan salinan expected. Berkas kosong, tes tanpa asersi, skip, log umum, evidence di luar direktori atau checksum salah harus gagal.
- Validator menguji dirinya dengan kasus ID hilang/ganda, status bertentangan, subkasus hilang, SHA berbeda, output salah walau hash baru, fixture diubah, tautan keluar, bukti preview pada S, smoke yang tidak dieksekusi dan penutupan prematur.
- Untuk Q.14, R.08 dan S.20 simpan fakta prasyarat terlebih dahulu, lalu jalankan validator fase. Hasil validator dan hash ZIP disimpan sebagai catatan terpisah agar tidak ada hash yang merujuk dirinya sendiri. Bila validasi gagal, buka kembali butir terkait. Pada akhir cocokkan checklist dengan indeks tanpa menghapus percobaan lama.

## 4. Build dan verifikasi kandidat

Gunakan Node sesuai package.json. Pastikan Playwright serta Chromium yang cocok dapat dipakai melalui `SMARTGRID_QA_PLAYWRIGHT` dan `SMARTGRID_QA_CHROMIUM` bila diperlukan. Siapkan berkas dari fase 0 dengan nama di bawah. Semua berkas harus ada dan hash cocok. Tetapkan variabel di setiap shell yang menjalankan suite. Tambahkan `SMARTGRID_P3_FIXTURE_DIR` sebagai kontrak baru P4 untuk arsip lengkap, parsial, usang dan paket F01–F07.

```powershell
$sha = (git rev-parse HEAD).Trim()
$runDir = Join-Path (Get-Location) 'qa/arunika-p4/<run>'
$fixtures = Join-Path $runDir 'baseline/fixtures'
$env:SMARTGRID_P2_P1_FIXTURE = Join-Path $fixtures 'project-p1.json'
$env:SMARTGRID_P2_FIXTURE = Join-Path $fixtures 'project-p2.json'
$env:SMARTGRID_REVIEW_FIXTURE = Join-Path $fixtures 'review-p2.json'
$env:SMARTGRID_P3_FIXTURE_DIR = Join-Path $fixtures 'p3'
$env:SMARTGRID_RELEASE_SHA = $sha
npm test
npm run build
Get-Content -Raw -LiteralPath dist/release.json
node tools/verify-arunika-p4.mjs manifest dist $sha
```

Ganti semua placeholder dengan nilai aktual. Jangan memakai direktori run lama untuk percobaan baru. Build membuat ulang dist. Pastikan tidak ada file pengguna atau proses build lain di sana. Simpan keluaran manifest sebelum dan sesudah QA serta salinan artefak teruji yang tidak berubah. Jalankan server `npm run qa` di shell terpisah pada port loopback kosong melalui `SMARTGRID_QA_PORT`. Catat PID milik Goal dan konfirmasi release.json pada URL yang benar. Jangan memakai port yang sedang dipakai proyek lain.

Contoh eksekusi suite setelah mengisi variabel. Gunakan PowerShell 7, simpan log dan cek exit code. Tulis laporan per suite walau gagal. Jika percobaan terhenti, lanjutkan pengujian independen untuk diagnosis dan jalankan ulang satu set lengkap sebelum mengklaim kelulusan.

```powershell
function Invoke-ArunikaP4Suites {
  param([string]$AttemptDir, [switch]$Production)
  $suites = @('engineering','workspace','review','browser','arunika-p3','home','arunika-p4')
  if (-not $Production) { $suites += 'analytics' }
  if (Test-Path -LiteralPath $AttemptDir) { throw 'Gunakan direktori percobaan baru' }
  New-Item -ItemType Directory -Path $AttemptDir -Force | Out-Null
  $failed = @()
  foreach ($name in $suites) {
    $env:SMARTGRID_QA_EVIDENCE = Join-Path $AttemptDir $name
    New-Item -ItemType Directory -Path $env:SMARTGRID_QA_EVIDENCE -Force | Out-Null
    $paramsNpm = @('run', "test:$name")
    if ($Production -and $name -in @('arunika-p3','home','arunika-p4')) {
      $paramsNpm += @('--','--smoke')
    }
    & npm @paramsNpm 2>&1 | Tee-Object -FilePath (Join-Path $AttemptDir "$name.log")
    $code = $LASTEXITCODE
    Add-Content -LiteralPath (Join-Path $AttemptDir 'results.txt') -Value "$name $code"
    if ($code -ne 0) { $failed += $name }
  }
  if ($failed.Count) { throw ("Suite gagal " + ($failed -join ', ')) }
}
$env:SMARTGRID_ENGINEERING_URL = 'http://127.0.0.1:4192'
$env:SMARTGRID_QA_URL = $env:SMARTGRID_ENGINEERING_URL
Remove-Item Env:SMARTGRID_SMOKE_URL -ErrorAction SilentlyContinue
$candidate = Join-Path $runDir "candidate/$sha/<attempt>"
Invoke-ArunikaP4Suites -AttemptDir $candidate
node tools/verify-arunika-p4.mjs suites $candidate $sha
node tools/verify-arunika-p4.mjs manifest dist $sha
node tools/verify-arunika-p4.mjs index $runDir $sha --through Q
```

Sesuaikan port contoh dengan server yang dipilih dan dukungan harness. Stop hanya server yang dibuat Goal. Uji OpenDSS lewat fixture beku independen di CI dan regenerasi terpisah dengan runtime sah bila tersedia. Untuk kondisi tambahan yang belum punya acuan, hasilkan terlebih dahulu menggunakan referensi independen. Tidak boleh memakai keluaran aplikasi yang sedang diuji sebagai nilai harapan tunggal.

## 5. Integrasi, deployment dan smoke produksi

1. Pastikan Q lulus, berkas yang sengaja diubah ditinjau, main mutakhir, branch, domain dan akun tepat. Periksa kembali deployment sehat, ID target pemulihan, waktu, manifest dan cara rollback yang didukung Pages. Simpan bukti tanpa rahasia. Jangan menjadikan SHA historis audit sebagai target rollback otomatis.
2. Integrasikan ke origin/main melalui cara yang diizinkan repo. Jika aturan mewajibkan PR, gunakan alur tersebut serta cek wajib. Verifikasi hasil integrasi terhadap commit teruji. Bila SHA aplikasi berubah, ulangi build dan Q pada SHA hasil integrasi. Jika workflow otomatis memublikasikan main, rencanakan verifikasi pada commit persis sebelum pemicu. Bila perubahan SHA tidak dapat dipastikan, gunakan jalur promosi terkendali yang tersedia. Jangan melompati proteksi atau mengirim dua deployment.
3. Pada alur unggah manual sesuai rilis P3, setelah main sama dengan SHA teruji dan hash dist identik, gunakan perintah berikut sekali. Jangan membangun ulang dist setelah lulus. Periksa status deployment yang ada sebelum mengulang perintah yang hasilnya tidak pasti.

```powershell
git fetch origin main
if ((git rev-parse origin/main).Trim() -ne $sha) { throw 'SHA main berubah. Ulangi pemeriksaan kandidat.' }
node tools/verify-arunika-p4.mjs index $runDir $sha --through Q
if ($LASTEXITCODE -ne 0) { throw 'Verifikasi kandidat gagal' }
wrangler pages deploy dist --project-name smartgridtwin-com --branch main --commit-hash $sha
```

4. Rekam receipt dan status Pages, ID, URL, branch, SHA dan waktu publikasi. Bandingkan manifest dan hash aset penting dengan deployment URL serta `https://smartgridtwin.com`. Periksa minimal HTML beranda, workspace dan studi, JS, CSS, worker, gambar OG, data contoh serta metodologi. Simpan byte/hash asli. Jika terjadi transformasi edge seperti beacon yang sudah dikenal, buktikan selisih tepatnya sebelum normalisasi. Perbedaan yang belum dijelaskan menghalangi penutupan.
5. Setelah R terverifikasi, jalankan S.01–S.20 pada HTTPS publik dengan profil bersih dan data sintetis. Gunakan fungsi dan variabel fixture dari bagian 4. Jangan memalsukan respons aplikasi, solver, endpoint atau manifest. Blokir analitik eksternal untuk menghindari event uji publik, pantau lalu lintas dan lakukan pengujian tag hanya di harness lokal. Uji URL sebenarnya dengan cache dingin dan reload, juga impor ulang lewat profil kedua.

```powershell
node tools/verify-arunika-p4.mjs index $runDir $sha --through R
if ($LASTEXITCODE -ne 0) { throw 'Identitas rilis belum lengkap' }
$env:SMARTGRID_ENGINEERING_URL = 'https://smartgridtwin.com'
$env:SMARTGRID_SMOKE_URL = $env:SMARTGRID_ENGINEERING_URL
Remove-Item Env:SMARTGRID_QA_URL -ErrorAction SilentlyContinue
$prod = Join-Path $runDir "production/$sha/<attempt>"
$publicBuild = Invoke-RestMethod -Uri 'https://smartgridtwin.com/release.json'
if ($publicBuild.commit -ne $sha) { throw 'Domain belum menyajikan kandidat' }
Invoke-ArunikaP4Suites -AttemptDir $prod -Production
node tools/verify-arunika-p4.mjs suites $prod $sha --production
if ($LASTEXITCODE -ne 0) { throw 'Smoke produksi gagal' }
$after = Invoke-RestMethod -Uri 'https://smartgridtwin.com/release.json'
if ($after.commit -ne $sha) { throw 'Versi berubah selama smoke' }
```

Kegagalan kritis produksi ditangani segera menurut bagian 6 tanpa menunggu seluruh suite berikutnya selesai. Periksa laporan yang menyatakan origin dan transport. Buka beberapa ekspor di profil baru, cek bahwa kasus yang seharusnya melanggar benar-benar ditolak. Catat versi sekali lagi setelah pembaruan dokumen penutupan.

## 6. Penanganan kegagalan

| Kondisi | Tindakan mandiri |
|---|---|
| Tes pra-rilis gagal | Simpan reproduksi dan log, bedakan cacat produk, fixture, CLI atau harness. Perbaiki penyebab, uji negatif dan kontrol, jalankan ulang pada kandidat bersih. Tahan upload sampai Q lulus. |
| Koneksi atau cache belum stabil | Periksa HTTP, DNS, status Pages, domain, cache dan SHA. Lakukan retry terbatas untuk baca idempoten, misalnya 5, 15, 30 dan 60 detik. Simpan respons gagal. Jangan menggunakan retry untuk menyembunyikan hasil fungsional gagal. |
| Smoke gagal karena alat | Buktikan dengan cek alternatif jaringan yang memeriksa keluaran sama. Perbaiki harness dan jalankan ulang suite terdampak beserta satu set final. Dokumentasikan bila hanya commit tes berubah. |
| Produksi baru rusak | Untuk regresi keputusan, kebocoran, kehilangan data, rute inti gagal atau gangguan material, cek dahulu deployment yang aktif masih rilis milik Goal. Kembalikan ke ID sehat yang diverifikasi melalui mekanisme resmi Pages yang tersedia. Cek manifest lama, akses beranda dan pembukaan salinan proyek asli. Simpan bukti, perbaiki di commit baru, ulangi Q/R/S. Jangan memulihkan dengan menghapus data lokal atau membatalkan riwayat Git. |
| Rilis pihak lain mendahului | Jangan timpa atau rollback rilis orang lain. Ambil posisi main terbaru, rekonsiliasi, ulangi validasi terdampak dan lanjutkan lewat alur sah. |
| Akses atau dependensi eksternal tidak tersedia | Coba jalur resmi lain yang sudah diizinkan. Selesaikan pekerjaan independen, simpan checkpoint dan laporkan hambatan spesifik bila seluruh jalur habis. Jangan membuat bukti palsu, mengubah syarat atau menyatakan selesai. |

## 7. Penutupan tanpa ketergantungan melingkar

1. Buat `production/<sha>/<attempt>/release-summary.json` dengan status aktual smoke, domain, ID dan URL deployment, SHA publik sebelum/sesudah, versi, hash artefak, suite dan hitungan, kondisi kontrol, hasil buruk yang diharapkan, waktu WIB, catatan pemulihan, asumsi model dan batas validasi. Gunakan jalur relatif untuk bukti. Buat salinan ringkas yang disanitasi untuk pemilik.
2. Susun bundel bukti terpilih dari daftar eksplisit. Sertakan hasil F01–F07, A–F, studi gabungan 168/3/4, cek independen, laporan, contoh cetak, screenshot ponsel/desktop, hasil validasi dan receipt publik. Hindari kredensial, proyek lain dan identitas pengguna. Buka kembali bundel dan periksa checksum. Catat receipt verifikasi bundel dan SHA-256 terpisah. Jangan menaruh hash bundel di dalam bundel itu sendiri.
3. Gunakan ringkasan dan bukti pembukaan bundel sebagai bukti S.20. Perbarui status checklist berdasarkan fakta. Jalankan validator penutupan, simpan hasilnya di luar indeks yang di-hash. Jika hasil gagal, koreksi data atau aplikasi sesuai penyebab dan ulangi hingga valid.

```powershell
node tools/verify-arunika-p4.mjs index $runDir $sha --closed
if ($LASTEXITCODE -ne 0) { throw 'Bukti rilis P4 belum lengkap' }
git status --short --branch
```

4. Simpan dokumentasi final di Git melalui jalur repo tanpa deploy ulang yang tidak diperlukan. Pisahkan commit aplikasi dan commit penutupan bila berbeda. Cocokkan ulang diff agar perubahan setelah uji hanya mencakup dokumen atau tes yang telah diulang. Jika SHA publik berubah, ulangi verifikasi artefak dan pengujian pada SHA yang benar. Pastikan status akhir 150/150 tetap valid, working tree tidak memuat sisa perubahan Goal yang belum ditangani dan pekerjaan pengguna aman.
5. Tutup Goal sebagai selesai hanya ketika produksi terverifikasi. Jawab dalam bahasa Indonesia dengan tautan rute publik, checklist, laporan dan bukti lokal, ID deployment, SHA, waktu, jumlah tes, hasil engineering sebelum/sesudah, pemulihan bila ada, keputusan asumsi serta batas yang tersisa.
