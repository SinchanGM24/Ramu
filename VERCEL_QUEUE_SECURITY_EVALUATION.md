# Evaluasi pembaruan keamanan Vercel Queue

Tanggal evaluasi: 27 November 2026.

Audit dependensi produksi proyek melaporkan lima paket: `@vercel/queue`,
`minimatch`, `@vercel/oidc`, `@vercel/cli-config`, dan `zod`. Temuan tersebut
berhubungan melalui dua cabang dependensi Queue; jumlah paket bukan jumlah jalur
serangan yang sudah terbukti pada RAMU.

## Kandidat yang diuji secara terpisah

Instalasi sementara menggunakan `@vercel/queue@0.8.0`, dengan override hanya di
bawah paket tersebut untuk `@vercel/oidc@5.0.0` dan `minimatch@11.0.1`.
Instalasi itu menarik `@vercel/cli-config@0.4.0` dan Zod yang telah diperbarui.
Audit instalasi sementara melaporkan nol kerentanan. Audit ini tidak mewakili
keseluruhan proyek.

Perbandingan dengan `scripts/verify-vercel-queue-compat.cjs` lulus untuk token
lingkungan sintetis, pengiriman, idempotency key, masa penyimpanan, callback,
acknowledgement, dan dua kondisi retry. Semua permintaan jaringan disimulasikan.
Pengujian ini bukan pengujian layanan Vercel, bukan pengujian PDF, dan tidak
membuktikan bahwa setiap jalur kredensial kompatibel.

Kandidat melampaui rentang versi yang diminta Queue. OIDC 5 menambahkan cara
membaca token dari file dan dapat memilih token yang berbeda jika sumber itu ada.
Karena itu, jangan terapkan override pada proyek utama hanya berdasarkan audit
atau simulasi lokal. Jangan mengganti Zod saja: cli-config versi lama menyertakan
kode Zod dalam paketnya. Jangan gunakan `npm audit fix --force` untuk kasus ini.

## Langkah verifikasi sebelum penerapan

1. Buat lingkungan preview Vercel yang terpisah. Pastikan proyek, database,
   penyimpanan objek, variabel lingkungan, dan antreannya tidak menggunakan data
   atau kredensial produksi. Gunakan akun dan data siswa uji.
2. Pada salinan kode untuk preview, tambahkan override berikut di objek
   `overrides` root, pertahankan override PostCSS yang ada, lalu perbarui lockfile
   dengan npm dan periksa hasil instalasi bersih:

   ```json
   {
     "@vercel/queue": {
       "@vercel/oidc": "5.0.0",
       "minimatch": "11.0.1"
     }
   }
   ```

3. Jalankan build, pengujian proyek, `npm audit --omit=dev`, dan skrip pembanding
   menggunakan instalasi Queue asli serta kandidat terisolasi. Pastikan versi Node
   pada preview memenuhi persyaratan semua dependensi.
4. Di preview, uji login dan sesi, antrean penerbitan, retry dan idempotensi,
   pembuatan serta penyimpanan PDF, lalu akses dan unduhan PDF wali. Pastikan
   raport terbit tidak berubah dan data sekolah lain tetap terisolasi.
5. Periksa log dan sumber token tanpa mencetak nilai kredensial. Hanya jika semua
   uji lulus, tinjau perubahan lockfile dan rencana rollback sebelum menerapkan
   override ke proyek utama. Jika uji gagal, pertahankan versi saat ini dan cari
   perbaikan resmi upstream atau alternatif yang sudah disetujui.

Untuk menjalankan skrip pembanding, arahkan argumen ke direktori paket Queue
yang terpasang bersama override kandidat:

```powershell
node scripts/verify-vercel-queue-compat.cjs "C:\path\to\candidate\node_modules\@vercel\queue"
```
