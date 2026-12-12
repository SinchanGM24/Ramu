export type TutorialStep = {
	title: string;
	description?: string;
	instructions: string[];
	image?: string;
	imageMobile?: string;
	imageAlt?: string;
	highlight?: { left: string; top: string; width: string; height: string };
	mobileHighlight?: { left: string; top: string; width: string; height: string };
};

export type TutorialRole = "SCHOOL_ADMIN" | "TEACHER" | "PRINCIPAL";

export type TutorialGuide = {
	id: string;
	title: string;
	description: string;
	keywords: string;
	roles: TutorialRole[];
	actionHref: string;
	actionLabel: string;
	steps: TutorialStep[];
};
