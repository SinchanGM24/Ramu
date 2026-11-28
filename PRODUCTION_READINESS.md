# Persiapan operasional RAMU di Vercel

Konfigurasi berikut belum menyediakan layanan cloud, membuat backup, atau
memasang alarm secara otomatis. Gunakan lingkungan preview dan data uji terpisah
sebelum produksi; jangan simpan nilai rahasia di repositori atau kirim lewat chat.

## Konfigurasi

- Siapkan PostgreSQL dan bucket kompatibel S3 yang privat. Rate limit memakai
  counter atomik PostgreSQL, sehingga tidak memerlukan Redis terpisah. Docker
  dan `localhost` pada komputer pengembang tidak dapat dipakai sebagai layanan
  lokal oleh Vercel.
- Jalankan migrasi sampai terbaru memakai kredensial migrasi terpisah. Runtime
  `DATABASE_URL` harus memakai role aplikasi tanpa SUPERUSER/BYPASSRLS; jangan
  memasukkan `DATABASE_MIGRATION_URL` pada environment runtime Vercel.
- Atur `FRONTEND_ORIGIN` dengan domain HTTPS sebenarnya; biarkan
  `NEXT_PUBLIC_API_URL` kosong untuk API di domain yang sama. Matikan demo mode.
- Atur `CRON_SECRET`, `OBJECT_STORAGE_*`, `PARENT_ACCESS_CREDENTIAL_KEY` dan
  `PLATFORM_AUTHENTICATOR_KEY` sesuai
  [backend/.env.example](backend/.env.example). Simpan kedua kunci enkripsi
  dengan aman dan tetap stabil; menggantinya dapat membuat data terenkripsi lama
  tidak terbaca. Simpan salinan kunci pada pengelola rahasia yang terlindungi.
- Di pengaturan environment Vercel aktifkan `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1`
  untuk mempertahankan batas unggahan foto 5 MB. Fitur ini masih beta dan
  memerlukan Fluid Compute serta memori Performance 4 GB; periksa ketersediaan
  paket dan biaya. Tetap uji multipart 5 MB pada deployment sebenarnya;
  pengaturan ini tidak memperbesar batas respons PDF.
- Di Vercel, periksa `TRUST_PROXY=true` agar pembatasan percobaan dapat membaca
  IP klien dari header yang disediakan Vercel. Jangan mempercayai header proxy
  pada server yang dapat diakses langsung dari internet; uji kasus dengan dan
  tanpa proxy tambahan sebelum mengaktifkannya.
- Jalankan `node scripts/check-production-config.cjs` pada lingkungan aman yang
  berisi variabel produksi. Pemeriksaan tidak mencetak nilainya, tidak menguji
  koneksi, izin database, bucket privat, ataupun aktivasi fitur di Vercel.

## Antrean dan pemantauan

Antrean utama tetap Vercel Queue. Cron terlindungi `CRON_SECRET` menjalankan
recovery harian (`04:00 UTC`) hingga 20 item dan tidak memulai item baru setelah
40 detik. Satu item yang sedang berjalan masih dapat melewati batas fungsi. Ini
cadangan terbatas, bukan jaminan pemulihan segera: bila antrean padat atau
publikasi lambat, sisa pekerjaan menunggu pemanggilan berikutnya. Pada paket
Vercel yang mendukung jadwal lebih sering, atur jadwal recovery sesuai kebutuhan
dan kapasitas; periksa batas paket dan biaya terlebih dahulu.

Pantau log `report_publication.queue_dispatch_failed`,
`report_publication.failed`, dan `report_publication.recovery_completed`.
Pasang alarm di penyedia observabilitas jika ada kegagalan pengiriman, atau jika
`staleItems` / `failedItems` pada recovery lebih besar dari nol. Counter tersebut
agregat lintas sekolah dan tidak memuat data siswa. Pengaturan alarm harus dibuat
di layanan yang dipilih; repository ini tidak mengirim notifikasi otomatis.
Pastikan endpoint cron mengembalikan sukses dan migrasi 059 sudah diterapkan.

## Backup dan uji pemulihan

1. Atur backup otomatis terenkripsi PostgreSQL dan bucket privat, termasuk
   versioning atau retensi pada penyedia penyimpanan. Jadwalkan sesuai kebutuhan
   sekolah dan ketentuan retensi; tentukan siapa yang menerima alarm kegagalan.
2. Simpan backup database, salinan objek, dan kunci enkripsi pada lokasi aman
   yang terpisah dari aplikasi. Jangan mencetak connection string atau kunci di
   log. Pastikan backup mencakup seluruh objek PDF dan gambar, bukan hanya tabel.
3. Secara berkala pulihkan salinan ke database dan bucket **uji terisolasi**
   menggunakan panduan penyedia. Jangan pernah menjalankan restore ke produksi
   untuk pengujian. Periksa login uji, isolasi sekolah, akses wali, dan PDF yang
   tersimpan; cocokkan inventaris objek dengan key di database.
4. Catat tanggal, durasi, hasil, dan penanggung jawab uji pemulihan. Uji ulang
   setelah perubahan infrastruktur atau kunci. Tidak ada bukti backup dapat
   dipulihkan sampai uji restore berhasil.

## Langkah akhir

Setelah pengujian deployment dan layanan lulus, tindak lanjuti lima temuan
dependensi Vercel sesuai [VERCEL_QUEUE_SECURITY_EVALUATION.md](VERCEL_QUEUE_SECURITY_EVALUATION.md).
