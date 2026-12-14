import type { DefaultTkArea } from "./default-tk-template";

// Transcribed from the supplied 3–4-year reference, pages 3–10.
// The original places the tolerance indicator under Motorik Kasar and labels
// the first Bahasa subarea "Belajar dan Pemecahan Masalah". Preserve both
// as in the source; the supplied template was reviewed by the user.
export const defaultTkTemplateAge3To4: DefaultTkArea[] = [
  {
    name: "Nilai-Nilai Agama dan Moral",
    subAreas: [
      {
        name: "Nilai-Nilai Agama dan Moral",
        indicators: [
          "Mengetahui perilaku yang berlawanan meskipun belum selalu dilakukan seperti pemahaman perilaku baik-buruk, benar-salah, sopan-tidak sopan",
          "Mengetahui arti kasih dan sayang kepada ciptaan Tuhan",
          "Mulai meniru doa pendek sesuai dengan agamanya",
        ],
      },
    ],
  },
  {
    name: "Fisik Motorik",
    subAreas: [
      {
        name: "Motorik Kasar",
        indicators: [
          "Menghormati (toleransi) agama orang lain",
          "Naik-turun tangga atau tempat yang lebih tinggi dengan kaki bergantian",
          "Meniti di atas papan yang cukup lebar",
          "Melompat turun dari ketinggian kurang lebih 20 cm (di bawah tinggi lutut anak)",
          "Meniru gerakan senam sederhana seperti menirukan gerakan pohon, kelinci melompat",
          "Berdiri dengan satu kaki",
        ],
      },
      {
        name: "Motorik Halus",
        indicators: [
          "Menuang air, pasir, atau biji-bijian ke dalam tempat penampung (mangkuk, ember)",
          "Memasukkan benda kecil ke dalam botol (potongan lidi, kerikil, biji-bijian)",
          "Meronce benda yang cukup besar",
          "Menggunting kertas mengikuti pola garis lurus",
        ],
      },
      {
        name: "Kesehatan dan Perilaku Keselamatan",
        indicators: [
          "Berat badan sesuai tingkat usia",
          "Tinggi badan sesuai tingkat usia",
          "Berat badan sesuai dengan standar tinggi badan",
          "Lingkar kepala sesuai tingkat usia",
          "Membersihkan kotoran (ingus)",
          "Menggosok gigi",
          "Memahami arti warna lampu lalu lintas",
          "Mengelap tangan dan muka sendiri",
          "Memahami kalau berjalan di sebelah kiri",
        ],
      },
    ],
  },
  {
    name: "Kognitif",
    subAreas: [
      {
        name: "Belajar dan Pemecahan Masalah",
        indicators: [
          "Paham bila ada bagian yang hilang dari suatu pola gambar seperti pada gambar wajah orang matanya tidak ada, mobil bannya copot, dsb",
          "Menyebutkan berbagai nama makanan dan rasanya (garam, gula atau cabai)",
          "Menyebutkan berbagai macam kegunaan dari benda",
          "Memahami persamaan antara dua benda",
          "Memahami perbedaan antara dua hal dari jenis yang sama seperti membedakan antara buah rambutan dan pisang; perbedaan antara ayam dan kucing",
          "Bereksperimen dengan bahan menggunakan cara baru",
          "Mengerjakan tugas sampai selesai",
          "Menjawab apa yang akan terjadi selanjutnya dari berbagai kemungkinan",
          "Menyebutkan bilangan angka 1-10",
          "Mengenal beberapa huruf atau abjad tertentu dari A-Z yang pernah dilihatnya",
        ],
      },
      {
        name: "Berpikir Logis",
        indicators: [
          "Menempatkan benda dalam urutan ukuran (paling kecil-paling besar)",
          "Mulai mengikuti pola tepuk tangan",
          "Mengenal konsep banyak dan sedikit",
          "Mengenali alasan mengapa ada sesuatu yang tidak masuk dalam kelompok tertentu",
          "Menjelaskan model/karya yang dibuatnya",
        ],
      },
      {
        name: "Berpikir Simbolik",
        indicators: [
          "Menyebutkan peran dan tugasnya (misal, koki tugasnya memasak)",
          "Menggambar atau membentuk sesuatu konstruksi yang mendeskripsikan sesuatu yang spesifik",
          "Melakukan aktivitas bersama teman dengan terencana (bermain berkelompok dengan memainkan peran tertentu seperti yang telah direncanakan)",
        ],
      },
    ],
  },
  {
    name: "Bahasa",
    subAreas: [
      {
        name: "Belajar dan Pemecahan Masalah",
        indicators: [
          "Pura-pura membaca cerita bergambar dalam buku dengan kata-kata sendiri",
          "Mulai memahami dua perintah yang diberikan bersamaan contoh: ambil mainan di atas meja lalu berikan kepada ibu pengasuh atau pendidik",
        ],
      },
      {
        name: "Mengungkapkan Bahasa",
        indicators: [
          "Mulai menyatakan keinginan dengan mengucapkan kalimat sederhana (6 kata)",
          "Mulai menceritakan pengalaman yang dialami dengan cerita sederhana",
        ],
      },
    ],
  },
  {
    name: "Sosial Emosional",
    subAreas: [
      {
        name: "Kesadaran Diri",
        indicators: [
          "Mengikuti aktivitas dalam suatu kegiatan besar (misal: piknik)",
          "Meniru apa yang dilakukan orang dewasa",
          "Bereaksi terhadap hal-hal yang tidak benar (marah bila diganggu)",
          "Mengatakan perasaan secara verbal",
        ],
      },
      {
        name: "Tanggungjawab Diri dan Orang Lain",
        indicators: [
          "Mulai bisa melakukan buang air kecil tanpa bantuan",
          "Bersabar menunggu giliran",
          "Mulai menunjukkan sikap toleran sehingga dapat bekerja dalam kelompok",
          "Mulai menghargai orang lain",
          "Mulai menunjukkan ekspresi menyesal ketika melakukan kesalahan",
        ],
      },
      {
        name: "Perilaku Prososial",
        indicators: [
          "Membangun kerjasama",
          "Memahami adanya perbedaan perasaan (teman takut, saya tidak)",
          "Meminjam dan meminjamkan mainan",
        ],
      },
    ],
  },
  {
    name: "Seni",
    subAreas: [
      {
        name: "Anak mampu membedakan antara bunyi dan suara",
        indicators: [
          "Mengenali berbagai macam suara dari kendaraan",
          "Meminta untuk diperdengarkan lagu favorit secara berulang",
        ],
      },
      {
        name: "Tertarik dengan kegiatan musik, gerakan orang, hewan maupun tumbuhan",
        indicators: [
          "Mendengarkan atau menyanyikan lagu",
          "Menggerakkan tubuh sesuai irama",
          "Bertepuk tangan sesuai irama musik",
          "Meniru aktivitas orang baik secara langsung maupun melalui media (misal, cara minum/cara bicara/perilaku seperti ibu)",
          "Bertepuk tangan dengan pola yang berirama (misalnya bertepuk tangan sambil mengikuti irama nyanyian)",
        ],
      },
      {
        name: "Tertarik dengan kegiatan atau karya seni",
        indicators: [
          "Menggambar dengan menggunakan beragam media (cat air, spidol, alat menggambar) dan cara (seperti finger painting, cat air, dll)",
          "Membentuk sesuatu dengan plastisin",
          "Mengamati dan membedakan benda di sekitarnya yang di luar rumah",
        ],
      },
    ],
  },
];
