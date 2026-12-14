import { defaultTkTemplateAge3To4 } from "./default-tk-template-age-3-4";
import { defaultTkTemplateAge5To6 } from "./default-tk-template-age-5-6";

// Ordered alongside the reviewed source indicators, never inferred from their text.
const labels: Record<3 | 5, Record<string, string[]>> = {
  3: {
    "1.1": [
      "mengenali perilaku baik dan kurang baik",
      "mengenal kasih sayang kepada ciptaan Tuhan",
      "menirukan doa pendek sesuai agamanya",
    ],
    "2.1": [
      "menghormati agama orang lain",
      "naik dan turun tangga dengan kaki bergantian",
      "meniti di atas papan yang cukup lebar",
      "melompat turun dari tempat yang rendah",
      "menirukan gerakan senam sederhana",
      "berdiri dengan satu kaki",
    ],
    "2.2": [
      "menuang bahan ke dalam wadah",
      "memasukkan benda kecil ke dalam botol",
      "meronce benda yang cukup besar",
      "menggunting mengikuti garis lurus",
    ],
    "2.3": [
      "berat badan sesuai tingkat usia",
      "tinggi badan sesuai tingkat usia",
      "berat badan sesuai tinggi badan",
      "lingkar kepala sesuai tingkat usia",
      "membersihkan ingus",
      "menggosok gigi",
      "mengenal arti warna lampu lalu lintas",
      "mengelap tangan dan muka sendiri",
      "memahami kebiasaan berjalan di sebelah kiri",
    ],
    "3.1": [
      "mengenali bagian yang hilang pada gambar",
      "menyebutkan makanan dan rasanya",
      "menyebutkan kegunaan benda",
      "mengenali persamaan dua benda",
      "mengenali perbedaan benda",
      "mencoba cara baru menggunakan bahan",
      "mengerjakan tugas hingga selesai",
      "memperkirakan apa yang akan terjadi",
      "menyebutkan bilangan satu sampai sepuluh",
      "mengenal beberapa huruf yang pernah dilihat",
    ],
    "3.2": [
      "mengurutkan benda berdasarkan ukuran",
      "mengikuti pola tepuk tangan",
      "mengenal konsep banyak dan sedikit",
      "mengenali benda yang tidak termasuk dalam kelompok",
      "menjelaskan karya yang dibuat",
    ],
    "3.3": [
      "menyebutkan peran dan tugasnya",
      "menggambar atau membentuk sesuatu yang dikenali",
      "merencanakan permainan peran bersama teman",
    ],
    "4.1": [
      "menceritakan gambar dalam buku dengan kata-kata sendiri",
      "memahami dua perintah yang diberikan bersamaan",
    ],
    "4.2": [
      "menyampaikan keinginan dengan kalimat sederhana",
      "menceritakan pengalaman secara sederhana",
    ],
    "5.1": [
      "mengikuti kegiatan bersama",
      "menirukan kegiatan orang dewasa",
      "menunjukkan reaksi saat merasa terganggu",
      "mengungkapkan perasaan dengan kata-kata",
    ],
    "5.2": [
      "buang air kecil tanpa bantuan",
      "menunggu giliran dengan sabar",
      "menunjukkan toleransi saat bekerja dalam kelompok",
      "menghargai orang lain",
      "menunjukkan penyesalan ketika melakukan kesalahan",
    ],
    "5.3": [
      "bekerja sama",
      "memahami perbedaan perasaan",
      "meminjam dan meminjamkan mainan",
    ],
    "6.1": [
      "mengenali berbagai suara kendaraan",
      "meminta lagu yang disukai untuk diperdengarkan kembali",
    ],
    "6.2": [
      "mendengarkan atau menyanyikan lagu",
      "menggerakkan tubuh mengikuti irama",
      "bertepuk tangan mengikuti irama musik",
      "menirukan kegiatan orang lain",
      "bertepuk tangan dengan pola berirama",
    ],
    "6.3": [
      "menggambar dengan berbagai media dan cara",
      "membentuk sesuatu dengan plastisin",
      "mengamati dan membedakan benda di luar rumah",
    ],
  },
  5: {
    "1.1": [
      "mengenal agama yang dianut",
      "melakukan ibadah",
      "menunjukkan perilaku jujur, suka menolong, dan sopan",
      "menjaga kebersihan diri dan lingkungan",
      "mengenal hari besar agama",
      "menghormati agama orang lain",
    ],
    "2.1": [
      "mengoordinasikan gerakan tubuh untuk kelenturan dan keseimbangan",
      "mengoordinasikan gerakan tubuh saat menirukan tarian atau senam",
      "mengikuti permainan fisik dengan aturan",
      "menggunakan tangan kanan dan kiri",
      "melakukan kegiatan kebersihan diri",
    ],
    "2.2": [
      "menggambar sesuai gagasan",
      "menirukan bentuk",
      "bereksplorasi dengan berbagai media dan kegiatan",
      "menggunakan alat tulis dan alat makan",
      "menggunting mengikuti pola",
      "menempel gambar dengan tepat",
      "menggambar secara rinci untuk mengekspresikan diri",
    ],
    "2.3": [
      "berat badan sesuai tingkat usia",
      "tinggi badan sesuai tingkat usia",
      "berat badan sesuai tinggi badan",
      "lingkar kepala sesuai tingkat usia",
      "menutup hidung dan mulut saat batuk atau bersin",
      "membersihkan dan membereskan tempat bermain",
      "mengenali situasi yang membahayakan diri",
      "memahami cara menyeberang",
      "mengenal kebiasaan yang kurang baik bagi kesehatan",
    ],
    "3.1": [
      "mengeksplorasi dan menyelidiki lingkungan",
      "menyelesaikan masalah sederhana dalam keseharian",
      "menerapkan pengalaman dalam situasi baru",
      "menunjukkan gagasan kreatif saat menyelesaikan masalah",
    ],
    "3.2": [
      "mengenal perbedaan ukuran",
      "memilih tema permainan atas inisiatif sendiri",
      "merencanakan kegiatan",
      "mengenal hubungan sebab dan akibat di lingkungan",
      "mengelompokkan benda berdasarkan warna, bentuk, dan ukuran",
      "mengelompokkan dan memasangkan benda berdasarkan cirinya",
      "mengenal pola berulang",
      "mengurutkan benda berdasarkan ukuran",
    ],
    "3.3": [
      "menyebutkan lambang bilangan satu sampai sepuluh",
      "menggunakan lambang bilangan untuk menghitung",
      "mencocokkan bilangan dengan lambangnya",
      "mengenal lambang huruf vokal dan konsonan",
      "menggambarkan benda melalui gambar atau tulisan",
    ],
    "4.1": [
      "memahami beberapa perintah secara bersamaan",
      "mengulang kalimat yang lebih kompleks",
      "memahami aturan permainan",
      "menunjukkan ketertarikan dan penghargaan terhadap bacaan",
    ],
    "4.2": [
      "menjawab pertanyaan yang lebih kompleks",
      "mengenali kelompok gambar dengan bunyi yang sama",
      "berkomunikasi secara lisan dan mengenal simbol awal",
      "menyusun kalimat sederhana yang lengkap",
      "mengungkapkan gagasan dengan beragam kata",
      "melanjutkan cerita yang didengar",
      "memahami gagasan dalam buku cerita",
    ],
    "4.3": [
      "menyebutkan simbol huruf yang dikenal",
      "mengenal bunyi awal nama benda",
      "mengenali gambar dengan bunyi awal yang sama",
      "memahami hubungan bunyi dan bentuk huruf",
      "membaca nama sendiri",
      "menulis nama sendiri",
      "memahami arti kata dalam cerita",
    ],
    "5.1": [
      "menyesuaikan diri dengan situasi",
      "berhati-hati terhadap orang yang belum dikenal",
      "mengenal dan mengelola perasaan secara wajar",
    ],
    "5.2": [
      "mengenal haknya",
      "menaati aturan kelas",
      "mengatur diri sendiri",
      "bertanggung jawab atas perilakunya",
    ],
    "5.3": [
      "bermain dengan teman sebaya",
      "mengenali dan merespons perasaan teman",
      "berbagi dengan orang lain",
      "menghargai hak, pendapat, dan karya orang lain",
      "menyelesaikan masalah dengan cara yang diterima secara sosial",
      "bekerja sama dengan teman",
      "menunjukkan sikap toleran",
      "mengekspresikan emosi sesuai situasi",
      "mengenal tata krama dan sopan santun",
    ],
    "6.1": [
      "bersenandung atau bernyanyi saat berkegiatan",
      "memainkan alat musik atau benda bersama teman",
    ],
    "6.2": [
      "menyanyikan lagu",
      "menggunakan alat musik untuk menirukan irama atau lagu",
      "bermain drama sederhana",
      "menggambar berbagai bentuk",
      "melukis dengan beragam cara dan objek",
      "membuat karya dengan berbagai bahan",
    ],
  },
};

export const AGE_NARRATIVE_METADATA_VERSION = 2;
export function ageNarrativeMetadata(
  age: 3 | 5,
  area: number,
  sub: number,
  position: number,
  description: string,
) {
  const template =
    age === 3 ? defaultTkTemplateAge3To4 : defaultTkTemplateAge5To6;
  const source =
    template[area - 1]?.subAreas[sub - 1]?.indicators[position - 1];
  const label = labels[age][`${area}.${sub}`]?.[position - 1];
  if (!label || source !== description) return null;
  const measurement = area === 2 && sub === 3 && position <= 4;
  const tolerance = age === 3 && area === 2 && sub === 1 && position === 1;
  const health =
    area === 2 &&
    ((sub === 3 && (age === 3 ? [5, 6, 8] : [5, 6, 9]).includes(position)) ||
      (age === 5 && sub === 1 && position === 5));
  const group = measurement
    ? "pertumbuhan-fisik"
    : tolerance
      ? "agama-dan-moral"
      : health
        ? "kesehatan-dan-keselamatan"
        : area === 1
          ? "agama-dan-moral"
          : area === 2
            ? sub === 1
              ? "motorik-kasar"
              : sub === 2
                ? "motorik-halus"
                : "kesehatan-dan-keselamatan"
            : `${({ 3: "kognitif", 4: "bahasa", 5: "sosial", 6: "seni" } as Record<number, string>)[area]}-${sub}`;
  const tag = measurement
    ? []
    : tolerance || area === 1
      ? ["agama"]
      : health
        ? ["kesehatan"]
        : area === 2
          ? [
              sub === 1
                ? "motorik-kasar"
                : sub === 2
                  ? "motorik-halus"
                  : "keselamatan",
            ]
          : [
              (
                {
                  3: "kognitif",
                  4: "bahasa",
                  5: "sosial",
                  6: "seni",
                } as Record<number, string>
              )[area],
            ];
  // Preferences are narrated as observations rather than developmental scores.
  const songPreference = age === 3 && area === 6 && sub === 1 && position === 2;
  const readingInterest =
    age === 5 && area === 4 && sub === 1 && position === 4;
  return {
    semanticGroup: songPreference
      ? "seni-lagu-favorit"
      : readingInterest
        ? "minat-bacaan"
        : group,
    competencyConcept: group,
    narrativeLabel: label,
    observationType: measurement
      ? "MEASUREMENT"
      : area === 2 && sub === 3 && !health
        ? "SAFETY"
        : "SKILL",
    narrativeMode:
      songPreference || readingInterest ? "INTEREST" : "DEVELOPMENTAL",
    recommendationTags: songPreference || readingInterest ? [] : tag,
  };
}
