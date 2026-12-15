import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { api } from "@/lib/api";
import type { ReportWorkspace } from "../types";
import { authSessionQueryOptions } from "@/features/auth/session";

export function useReportWorkspace(reportId: string) {
	const queryClient = useQueryClient();
	const session = useQuery(authSessionQueryOptions);
	const workspace = useQuery({
		queryKey: ["report-workspace", reportId],
		queryFn: () => api<ReportWorkspace | null>(`/reports/${reportId}/workspace`),
	});
	const refresh = useCallback(() => {
		void queryClient.invalidateQueries({ queryKey: ["report-workspace", reportId] });
		void queryClient.invalidateQueries({ queryKey: ["report-completeness", reportId] });
	}, [queryClient, reportId]);
	return { refresh, workspace, session };
}
