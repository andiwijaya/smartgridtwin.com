# Solar Lab · Misi rumah off-grid

## PRD MVP

Pemain pemula belajar mengapa baterai rumah bisa mencapai batas minimum dan bagaimana mengurangi beban sebelum listrik padam. Solar Lab tersedia langsung dari beranda sebagai mode yang bisa diulang.

- [x] Rumah siap pakai dengan panel surya, MPPT, baterai, inverter, kulkas, dan TV.
- [x] Misi dari pukul 06.00 sampai 06.00 hari berikutnya, sekitar empat menit saat berjalan tanpa jeda.
- [x] Spesifikasi, cuaca, dan isi awal baterai sama di setiap percobaan. TV menyala saat mulai.
- [x] Tombol jeda, lanjut, dan kontrol TV. Mengubah TV saat dijeda segera mengubah daya yang diminta tanpa menggeser waktu.
- [x] Peringatan memperkirakan waktu kulkas padam jika TV tetap menyala. Pemain punya kesempatan mencegahnya pada percobaan pertama.
- [x] Misi berjalan sampai pagi dan gagal bila kulkas sempat padam. Catat jam padam pertama dan total durasi padam.
- [x] Hasil membandingkan percobaan pemain dan skenario TV terus menyala dengan titik awal yang sama.
- [x] Diorama 3D dengan komponen yang bisa dipilih, meter V/A/W/Wh, dan kontrol TV di panel desktop serta HP.

## Arsitektur

- `solar-lab/model.mjs` menghitung keseimbangan energi per lima menit simulasi dengan batas daya dan efisiensi perangkat. Perhitungan padam mencatat pecahan interval jika baterai mencapai batas minimum di tengah interval. Prakiraan dan pembanding memakai model yang sama.
- `solar-lab/lab.mjs` menangani waktu permainan, kontrol, peringatan, grafik baterai, dan hasil. Skala waktu diagram, model, dan pengukuran tetap sinkron saat misi dijeda.
- `solar-lab/diorama.mjs` menampilkan rumah dan aliran daya dari model. Three.js dimuat terpisah. Tombol komponen dan meter tetap dapat dipakai jika WebGL gagal.
- `tools/build-site.mjs` memberi versi pada berkas CSS dan JavaScript Solar Lab untuk rilis situs statis.

## Fase berikutnya

1. Tambahkan pilihan cuaca dan profil beban setelah misi awal.
2. Tambahkan mode rakit dengan koneksi, spesifikasi yang dapat diubah, validasi kompatibilitas, dan skenario gangguan.
3. Kembangkan mode planning dengan profil konsumsi harian, sizing, BOM, estimasi biaya, dan desain yang bisa dibagikan. Tetapkan kriteria validasi tersendiri untuk keluaran perencanaan.
4. Pertimbangkan integrasi PLN dan perluasan ke sistem hybrid atau microgrid.
