"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { authSessionQueryOptions } from "@/features/auth/session";
import { translateAcademicText, type GroupTerminology } from "@/lib/academic-terminology";

export type { GroupTerminology } from "@/lib/academic-terminology";
export const terminologyQueryKey = ["academic", "terminology"] as const;

export function useAcademicTerminology() {
	const session = useQuery(authSessionQueryOptions);
	const queryKey = [...terminologyQueryKey, session.data?.schoolId] as const;
	const query = useQuery({
		queryKey,
		queryFn: () => api<{ terminology: GroupTerminology }>("/academic/terminology"),
		enabled: Boolean(session.data?.schoolId),
		staleTime: 60000,
	});
	const terminology = query.data?.terminology ?? "KELOMPOK";
	function term(text: string) {
		return translateAcademicText(text, terminology);
	}
	return { terminology, term, query, queryKey };
}
