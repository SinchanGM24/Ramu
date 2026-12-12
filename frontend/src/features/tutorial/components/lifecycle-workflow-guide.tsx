import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function LifecycleWorkflowGuide() {
	return (
		<section id="alur-perpindahan-kelulusan" className="pb-6 pt-2">
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div>
					<p className="text-sm font-semibold text-brand-700">
						Alur kerja · Guru, Kepala Sekolah, dan Admin Sekolah
					</p>
					<p className="mt-2 max-w-3xl text-sm leading-6 text-[#526358]">
						Ikuti pengajuan murid dari guru sampai keputusan Kepala Sekolah, serta cara Admin
						Sekolah memproses tindakan secara langsung.
					</p>
				</div>
				<Link
					href="/app/academic/lifecycle"
					className="inline-flex items-center gap-2 rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
				>
					Buka perpindahan dan kelulusan <ArrowUpRight size={16} />
				</Link>
			</div>
			<video
				className="mt-5 aspect-video w-full rounded-xl bg-brand-950"
				controls
				preload="none"
				playsInline
			>
				<source src="/tutorial/alur-perpindahan-kelulusan.mp4" type="video/mp4" />
				Browser Anda tidak mendukung pemutaran video.
			</video>
			<ol className="mt-6 list-decimal space-y-3 pl-5 text-sm leading-6 text-[#526358]">
				<li>
					<strong className="text-brand-950">Guru:</strong> pilih murid, isi tujuan atau tanggal
					kelulusan, lalu kirim pengajuan.
				</li>
				<li>
					<strong className="text-brand-950">Kepala Sekolah:</strong> buka pengajuan dan pilih
					Setujui atau isi catatan lalu pilih Tolak.
				</li>
				<li>
					<strong className="text-brand-950">Jika disetujui:</strong> perpindahan diproses sesuai
					tanggal efektif, atau murid yang lulus masuk ke Arsip.
				</li>
				<li>
					<strong className="text-brand-950">Jika ditolak:</strong> guru melihat catatan,
					memperbaiki pengajuan, dan dapat mengajukannya kembali.
				</li>
				<li>
					<strong className="text-brand-950">Admin Sekolah:</strong> dapat memilih murid dan
					mengonfirmasi perpindahan atau kelulusan secara langsung.
				</li>
			</ol>
		</section>
	);
}
