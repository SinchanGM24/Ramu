export type Analytics = {
	semester: { name: string; year: string } | null;
	classes: {
		id: string;
		name: string;
		students: number;
		not_created: number;
		draft: number;
		review: number;
		approved: number;
		published: number;
	}[];
	areas: { name: string; code: string; total: number }[];
};
