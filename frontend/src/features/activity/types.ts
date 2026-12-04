export type ActivityItem = {
	id: string;
	action: string;
	created_at: string;
	actor_name: string | null;
	student_name: string | null;
	reason: string | null;
};
export type ActivityResult = { items: ActivityItem[]; total: number; page: number; limit: number };
export type ClassProgress = {
	id: string;
	name: string;
	students: number;
	not_created: number;
	draft: number;
	review: number;
	approved: number;
	published: number;
};
export type ReportProgress = {
	semester: { name: string; year: string } | null;
	classes: ClassProgress[];
};
