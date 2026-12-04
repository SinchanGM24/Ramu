"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { authSessionQueryOptions } from "@/features/auth/session";
import { api } from "@/lib/api";
import { DOMICILE_TIME_ZONE } from "@/lib/local-date";

export type CurrentSchool = {
	id: string;
	name: string;
	address?: string | null;
	phone?: string | null;
	time_zone: string;
	has_logo?: boolean;
	updated_at?: string;
};
export const schoolQueryKey = (schoolId: string | undefined) =>
	["school", "current", schoolId] as const;
const SchoolTimeZoneContext = createContext(DOMICILE_TIME_ZONE);
export function useSchoolTimeZone() {
	return useContext(SchoolTimeZoneContext);
}

export function SchoolTimeZoneProvider({ children }: { children: ReactNode }) {
	const session = useQuery(authSessionQueryOptions);
	const canLoadSchool = Boolean(session.data?.schoolId) && !session.data?.mustChangePassword;
	const school = useQuery({
		queryKey: schoolQueryKey(session.data?.schoolId),
		queryFn: () => api<CurrentSchool>("/schools/current"),
		enabled: canLoadSchool,
		staleTime: 60_000,
	});
	if (session.isPending || (canLoadSchool && school.isPending))
		return (
			<p role="status" className="p-6">
				Memuat pengaturan sekolah…
			</p>
		);
	if (canLoadSchool && school.isError)
		return (
			<div className="p-6">
				<p role="alert">Pengaturan sekolah belum dapat dimuat.</p>
				<button className="mt-2 underline" onClick={() => void school.refetch()}>
					Coba lagi
				</button>
			</div>
		);
	return (
		<SchoolTimeZoneContext.Provider value={school.data?.time_zone ?? DOMICILE_TIME_ZONE}>
			{children}
		</SchoolTimeZoneContext.Provider>
	);
}
