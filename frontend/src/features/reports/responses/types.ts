export type ResponseItem = {
	report_id: string;
	student_name: string;
	class_name: string | null;
	academic_year: string;
	semester: string;
	content: string;
	updated_at: string;
};
export type ResponseList = { items: ResponseItem[]; total: number };
export type Option = { id: string; name: string; academic_year_id?: string };
