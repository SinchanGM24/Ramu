export type Guardian = {
	id: string;
	name: string;
	relationship: string;
	phone: string;
	occupation?: string | null;
	is_primary: boolean;
	is_delivery_recipient?: boolean;
};

export type Enrollment = {
	id: string;
	academic_year_name: string;
	class_name?: string;
	status: string;
	started_at?: string;
};

export type PublishedReport = {
	id: string;
	academic_year_name: string;
	semester_name: string;
	version_number: number;
	published_at: string;
};

export type ParentIdentity = {
	parentName?: string;
	fatherName?: string;
	motherName?: string;
	guardianName?: string;
	fatherOccupation?: string;
	motherOccupation?: string;
	streetAddress?: string;
	phone?: string;
	village?: string;
	district?: string;
	city?: string;
	province?: string;
};

export type StudentProfile = {
	parent_identity?: ParentIdentity;
	photo_storage_key?: string | null;
	id: string;
	name: string;
	student_number?: string | null;
	birth_date?: string | null;
	birth_place?: string | null;
	nickname?: string | null;
	gender?: "MALE" | "FEMALE" | null;
	religion?: string | null;
	child_order?: number | null;
	address?: string | null;
	guardians: Guardian[];
	enrollments?: Enrollment[];
	publishedReports?: PublishedReport[];
};
