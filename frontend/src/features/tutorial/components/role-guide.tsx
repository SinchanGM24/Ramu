import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { TutorialGuide } from "../types";
import { TutorialStepList } from "./tutorial-step-list";

export function RoleGuide({ guide }: { guide: TutorialGuide }) {
	return (
		<article id={guide.id} className="pb-6 pt-2">
			<div className="mb-7 flex flex-wrap items-start justify-between gap-4">
				<div>
					<p className="text-sm font-semibold text-brand-700">Panduan pekerjaan</p>
				</div>
				<Link
					href={guide.actionHref}
					className="inline-flex items-center gap-2 rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
				>
					{guide.actionLabel} <ArrowUpRight size={16} />
				</Link>
			</div>
			<TutorialStepList steps={guide.steps} />
		</article>
	);
}
