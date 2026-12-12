import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { setupSteps } from "../data";
import { TutorialStepList } from "./tutorial-step-list";

export function SetupGuide({ canOpen }: { canOpen: boolean }) {
	return (
		<article id="persiapan-sekolah" className="pb-6 pt-2">
			<div className="mb-7 flex flex-wrap items-start justify-between gap-4">
				<div>
					<p className="text-sm font-semibold text-brand-700">Panduan pekerjaan · Admin Sekolah</p>
				</div>
				{canOpen ? (
					<Link
						href="/app/academic"
						className="inline-flex items-center gap-2 rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
					>
						Buka akademik <ArrowUpRight size={16} />
					</Link>
				) : null}
			</div>
			<TutorialStepList steps={setupSteps} />
			<p className="mt-8 rounded-xl bg-brand-50 p-4 text-sm leading-6 text-brand-900">
				Setelah guru masuk, buka Raport → Pengisian raport untuk memilih murid dari kelompok yang
				ditugaskan dan mulai mengisi raport.
			</p>
		</article>
	);
}
