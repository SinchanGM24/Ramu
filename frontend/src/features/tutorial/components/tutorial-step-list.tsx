import type { TutorialStep } from "../types";
import { TutorialImage } from "./tutorial-image";

export function TutorialStepList({ steps }: { steps: TutorialStep[] }) {
	return (
		<ol className="space-y-8">
			{steps.map((step, index) => (
				<li
					key={step.title}
					className={`grid gap-4 md:items-start ${step.image && step.imageAlt ? "md:grid-cols-[minmax(0,1fr)_260px]" : ""}`}
				>
					<div className="flex min-w-0 gap-3">
						<span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-800">
							{index + 1}
						</span>
						<div className="min-w-0">
							<h3 className="font-bold text-brand-950">{step.title}</h3>
							{step.description ? (
								<p className="mt-1 max-w-3xl text-sm leading-6 text-[#526358]">
									{step.description}
								</p>
							) : null}
							<ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6 text-[#526358]">
								{step.instructions.map((instruction) => (
									<li key={instruction}>{instruction}</li>
								))}
							</ol>
						</div>
					</div>
					{step.image && step.imageAlt ? (
						<TutorialImage
							src={step.image}
							mobileSrc={step.imageMobile}
							alt={step.imageAlt}
							title={step.title}
							highlight={step.highlight}
							mobileHighlight={step.mobileHighlight}
						/>
					) : null}
				</li>
			))}
		</ol>
	);
}
