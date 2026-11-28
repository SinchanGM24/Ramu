export type ArchivedStudent = {
	id: string;
	name: string;
	student_number?: string | null;
};

export type ArchiveHistory = {
	id: string;
	student_name: string;
	action: string;
	effective_on: string;
	reason?: string | null;
};
