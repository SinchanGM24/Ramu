import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { sharingSteps } from "../data";
import { TutorialStepList } from "./tutorial-step-list";

export function SharingGuide({ canOpen }: { canOpen: boolean }) {
	return (
		<article id="bagikan-raport" className="pb-6 pt-2">
			<div className="mb-7 flex flex-wrap items-start justify-between gap-4">
				<div>
					<p className="text-sm font-semibold text-brand-700">
						Panduan pekerjaan · Admin sekolah dan guru yang ditugaskan
					</p>
				</div>
				{canOpen ? (
					<Link
						href="/app/reports/publication"
						className="inline-flex items-center gap-2 rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
					>
						Buka publikasi <ArrowUpRight size={16} />
					</Link>
				) : null}
			</div>
			<TutorialStepList steps={sharingSteps} />
		</article>
	);
}
