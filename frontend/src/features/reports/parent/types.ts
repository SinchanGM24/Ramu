export type ParentReportItem = {
	area_name?: string;
	sub_area_name?: string;
	description: string;
	code: string;
};

export type ParentReport = {
	school?: { name?: string | null; logo_storage_key?: string | null; time_zone?: string | null };
	student?: {
		photo_storage_key?: string | null;
		name?: string;
		nickname?: string | null;
		student_number?: string | null;
		class_name?: string | null;
		birth_date?: string | null;
		birth_place?: string | null;
		gender?: string | null;
		religion?: string | null;
		child_order?: number | null;
		address?: string | null;
	};
	semester?: { name?: string; academic_year_name?: string };
	assessments?: ParentReportItem[];
	narratives?: { name: string; content: string }[];
	growth?: {
		weight_kg?: string | number | null;
		height_cm?: string | number | null;
		head_circumference_cm?: string | number | null;
	} | null;
	attendance?: { sick_days?: number; permission_days?: number; unexcused_days?: number } | null;
	extracurricular?: { activity_name: string; grade: string }[];
	guardians?: {
		name?: string;
		relationship?: string;
		phone?: string | null;
		occupation?: string | null;
	}[];
	portfolio?: { original_filename?: string; caption?: string | null }[];
	teachers?: { name?: string; phone?: string | null }[];
};
export type ParentBook = {
	studentName: string;
	reports: { id: string; semester: string; academicYear: string }[];
};
export type ParentReportMedia = { hasPhoto: boolean; hasLogo: boolean };
