import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { api } from "@/lib/api";
import type { ProgressPage, Semester } from "../types";
import { pageSize } from "../utils";
import { authSessionQueryOptions } from "@/features/auth/session";

export function useReportProgress() {
	const queryClient = useQueryClient();
	const router = useRouter();
	const session = useQuery(authSessionQueryOptions);
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(1);
	const [classGroupId, setClassGroupId] = useState("");
	const [error, setError] = useState("");
	const [creatingStudentId, setCreatingStudentId] = useState<string | null>(null);
	const debouncedSearch = useDebouncedValue(search);
	const activeSemester = useQuery({
		queryKey: ["academic", "active-semester"],
		queryFn: () => api<Semester | null>("/academic/active-semester"),
	});
	const semesterId = activeSemester.data?.id || "";
	const classes = useQuery({
		queryKey: ["academic", "class-groups", "active"],
		queryFn: () => api<{ id: string; name: string }[]>("/academic/class-groups?activeOnly=true"),
	});
	const progress = useQuery({
		queryKey: ["reports", "progress", semesterId, page, debouncedSearch, classGroupId],
		enabled: Boolean(semesterId),
		queryFn: ({ signal }) =>
			api<ProgressPage>(
				`/reports/progress?semesterId=${semesterId}&view=EDITOR&page=${page}&limit=${pageSize}&search=${encodeURIComponent(debouncedSearch)}&classGroupId=${encodeURIComponent(classGroupId)}`,
				{ signal },
			),
	});
	const items = progress.data?.items ?? [];
	const counts = progress.data?.summary ?? {
		total: 0,
		notCreated: 0,
		draft: 0,
		review: 0,
		publish: 0,
		published: 0,
	};

	useEffect(() => {
		setPage(1);
	}, [debouncedSearch, semesterId, classGroupId]);

	async function createDraft(studentId: string) {
		if (!semesterId || creatingStudentId) return;
		setError("");
		setCreatingStudentId(studentId);
		try {
			const report = await api<{ id: string }>(`/reports/students/${studentId}/draft`, {
				method: "POST",
				body: JSON.stringify({ semesterId }),
			});
			await queryClient.invalidateQueries({ queryKey: ["reports"] });
			router.push(`/app/reports/${report.id}`);
		} catch (reason) {
			setError(reason instanceof Error ? reason.message : "Draf raport tidak dapat dibuat.");
		} finally {
			setCreatingStudentId(null);
		}
	}

	return {
		activeSemester,
		canAdjust: session.data?.role === "SCHOOL_ADMIN" || session.data?.role === "TEACHER",
		classes,
		classGroupId,
		counts,
		createDraft,
		creatingStudentId,
		error,
		items,
		page,
		progress,
		search,
		semesterId,
		setPage,
		setClassGroupId,
		setSearch,
	};
}
