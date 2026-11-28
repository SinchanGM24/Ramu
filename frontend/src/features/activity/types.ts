export type ActivityItem = {
	id: string;
	action: string;
	created_at: string;
	actor_name: string | null;
	student_name: string | null;
	reason: string | null;
};
export type ActivityResult = { items: ActivityItem[]; total: number; page: number; limit: number };
