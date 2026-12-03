export type ReviewReport = {
	id: string;
	status: "SUBMITTED" | "IN_REVIEW";
	submitted_at: string | null;
	student_name: string;
	semester_name: string;
};

export type Completeness = {
	complete: boolean;
	missingAssessments: string[];
	missingNarratives: string[];
	missingSemesterData: boolean;
};

export type ReviewSummary = {
	areas: { name: string; bb: number; mb: number; bsh: number; bsb: number; unfilled: number }[];
	growth: {
		weight_kg: string | number | null;
		height_cm: string | number | null;
		head_circumference_cm: string | number | null;
	} | null;
	attendance: { sick_days: number; permission_days: number; unexcused_days: number } | null;
	extracurricular: { activity_name: string; grade: string }[];
};
