export function WorkflowGuide({
	showSharing,
	onShowSharing,
}: {
	showSharing: boolean;
	onShowSharing: () => void;
}) {
	return (
		<section id="alur-raport" className="pb-6 pt-2">
			<p className="text-sm font-semibold text-brand-700">
				Alur kerja · Guru, Kepala Sekolah, dan Admin Sekolah
			</p>
			<p className="mt-2 max-w-3xl text-sm leading-6 text-[#526358]">
				Setelah sekolah siap, ikuti perjalanan raport dari guru ke Kepala Sekolah, lalu ke Admin
				Sekolah.
			</p>
			<video
				className="mt-5 aspect-video w-full rounded-xl bg-brand-950"
				controls
				preload="none"
				playsInline
			>
				<source src="/tutorial/alur-raport.mp4?v=2" type="video/mp4" />
				Browser Anda tidak mendukung pemutaran video.
			</video>
			<ol className="mt-6 grid gap-4 text-sm leading-6 text-[#526358] sm:grid-cols-3">
				<li>
					<strong className="block text-brand-950">Guru mengisi</strong>Buka raport murid → Lengkapi
					penilaian dan data semester → Kirim untuk ditinjau.
				</li>
				<li>
					<strong className="block text-brand-950">Kepala Sekolah meninjau</strong>Buka raport yang
					dikirim → Periksa → Setujui atau minta perbaikan.
				</li>
				<li>
					<strong className="block text-brand-950">Admin menerbitkan</strong>Buka Publikasi & kirim
					→ Terbitkan raport yang sudah disetujui.
				</li>
			</ol>
			{showSharing ? (
				<a
					href="#panduan=bagikan-raport"
					onClick={onShowSharing}
					className="mt-5 inline-block text-sm font-semibold text-brand-800 underline underline-offset-4"
				>
					Lanjutkan: bagikan raport kepada wali
				</a>
			) : null}
		</section>
	);
}
