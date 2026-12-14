"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, UserRoundX } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { authSessionQueryOptions } from "@/features/auth/session";
import { EnrollmentHistory } from "./components/enrollment-history";
import { GuardiansSection } from "./components/guardians-section";
import { StudentIdentityCard } from "./components/student-identity-card";
import { StudentPhoto } from "./components/student-photo";
import { StudentProfileForm } from "./components/student-profile-form";
import type { StudentProfile } from "./types";

export function StudentProfilePage({ id }: { id: string }) {
	return (
		<Suspense fallback={<LoadingState label="Memuat profil murid..." />}>
			<StudentProfileContent id={id} />
		</Suspense>
	);
}

function StudentProfileContent({ id }: { id: string }) {
	const queryClient = useQueryClient();
	const searchParams = useSearchParams();
	const returnTarget = getStudentReturnTarget(
		searchParams.get("from"),
		searchParams.get("reportId"),
	);
	const [notice, setNotice] = useState("");
	const session = useQuery(authSessionQueryOptions);
	const canEdit = session.data?.role === "SCHOOL_ADMIN" || session.data?.role === "TEACHER";
	const student = useQuery({
		queryKey: ["student", id],
		queryFn: () => api<StudentProfile | null>(`/students/${id}`),
	});
	const update = useMutation({
		mutationFn: (body: unknown) =>
			api(`/students/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
		onSuccess: () => {
			setNotice("Profil murid tersimpan.");
			queryClient.invalidateQueries({ queryKey: ["student", id] });
			queryClient.invalidateQueries({ queryKey: ["students"] });
		},
		onError: (error) =>
			setNotice(error instanceof Error ? error.message : "Profil murid belum tersimpan."),
	});

	if (student.isLoading) return <LoadingState label="Memuat profil murid..." />;
	if (!student.data) return <StudentNotFound returnTarget={returnTarget} />;

	const value = student.data;

	return (
		<>
			<PageHeader
				eyebrow="Data murid"
				title={`Profil ${value.name}`}
				description="Data ini tampil sebagai identitas baca-saja pada editor, pratinjau, dan raport terbit."
				action={
					<Link href={returnTarget.href}>
						<Button variant="secondary">
							<ArrowLeft className="mr-1 size-4" />
							{returnTarget.label}
						</Button>
					</Link>
				}
			/>
			{notice ? <ProfileNotice notice={notice} /> : null}
			<StudentIdentityCard student={value} />
			<StudentPhoto studentId={id} hasPhoto={Boolean(value.photo_storage_key)} canEdit={canEdit} />
			<div className="space-y-6">
				<StudentProfileForm
					canEdit={canEdit}
					student={value}
					pending={update.isPending}
					onSubmit={(body) => update.mutate(body)}
				/>
				<EnrollmentHistory
					enrollments={value.enrollments ?? []}
					publishedReports={value.publishedReports ?? []}
					studentId={id}
				/>
				<GuardiansSection studentId={id} guardians={value.guardians} canEdit={canEdit} />
			</div>
		</>
	);
}

function StudentNotFound({ returnTarget }: { returnTarget: { href: string; label: string } }) {
	return (
		<EmptyState
			icon={UserRoundX}
			title="Murid tidak ditemukan"
			description="Data murid mungkin sudah tidak tersedia atau Anda tidak memiliki akses ke halaman ini."
			action={
				<Link href={returnTarget.href}>
					<Button variant="secondary">{returnTarget.label}</Button>
				</Link>
			}
		/>
	);
}

function getStudentReturnTarget(from: string | null, reportId: string | null) {
	if (from === "deliveries" && reportId) {
		return { href: `/app/reports/${reportId}/deliveries`, label: "Kembali ke pengiriman" };
	}

	return { href: "/app/academic/students", label: "Kembali ke data murid" };
}

function ProfileNotice({ notice }: { notice: string }) {
	return (
		<p
			className={`mb-5 rounded-xl border p-3 text-sm ${notice.endsWith("tersimpan.") ? "border-emerald-100 bg-emerald-50 text-emerald-800" : "border-red-100 bg-red-50 text-red-700"}`}
		>
			{notice}
		</p>
	);
}
