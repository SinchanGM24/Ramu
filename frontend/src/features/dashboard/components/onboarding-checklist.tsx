"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { useAcademicTerminology } from "@/features/academic/terminology";

type Onboarding = {
	schoolProfile: boolean;
	academicYear: boolean;
	activeSemester: boolean;
	classGroup: boolean;
	teacherAssignment: boolean;
	placedStudent: boolean;
};

const steps: { key: keyof Onboarding; label: string; href: string }[] = [
	{ key: "schoolProfile", label: "Lengkapi nama dan alamat sekolah", href: "/app/settings/school" },
	{ key: "academicYear", label: "Aktifkan tahun ajaran", href: "/app/academic" },
	{ key: "activeSemester", label: "Aktifkan semester", href: "/app/academic" },
	{ key: "classGroup", label: "Tambahkan kelas", href: "/app/academic" },
	{ key: "teacherAssignment", label: "Buat akun dan tugaskan guru", href: "/app/academic" },
	{ key: "placedStudent", label: "Tambahkan dan tempatkan murid", href: "/app/academic/students" },
];

export function OnboardingChecklist() {
	const { term } = useAcademicTerminology();
	const query = useQuery({
		queryKey: ["dashboard", "onboarding"],
		queryFn: () => api<Onboarding>("/dashboard/onboarding"),
	});
	return (
		<section className="rounded-2xl border border-[#e7e7dc] bg-[#fffdf8] p-5 sm:p-6">
			<h2 className="font-bold text-brand-950">Persiapan sekolah</h2>
			<p className="mt-1 text-sm text-[#637065]">
				Lengkapi langkah berikut agar sekolah siap mengisi raport.
			</p>
			{query.isLoading ? (
				<p className="mt-5 text-sm">Memeriksa persiapan…</p>
			) : query.isError ? (
				<p role="alert" className="mt-5 text-sm text-red-700">
					Persiapan belum dapat dimuat.{" "}
					<button
						type="button"
						className="font-semibold underline"
						onClick={() => void query.refetch()}
					>
						Coba lagi
					</button>
				</p>
			) : query.data ? (
				<>
					<p className="mt-4 text-sm font-semibold text-[#35443a]">
						{steps.filter((step) => query.data?.[step.key]).length} dari {steps.length} langkah
						selesai
					</p>
					<div className="mt-3 divide-y divide-[#e7e7dc]">
						{steps.map((step) => (
							<Link
								key={step.key}
								href={step.href}
								className="flex items-center gap-3 py-3 text-sm text-[#314137] hover:text-brand-700"
							>
								{query.data?.[step.key] ? (
									<CheckCircle2 className="size-5 shrink-0 text-brand-700" aria-hidden="true" />
								) : (
									<Circle className="size-5 shrink-0 text-[#899188]" aria-hidden="true" />
								)}
								<span className="flex-1">{term(step.label)}</span>
								<span className="text-xs text-[#637065]">
									{query.data?.[step.key] ? "Selesai" : "Belum selesai"}
								</span>
								<ArrowRight size={16} aria-hidden="true" />
							</Link>
						))}
					</div>
					{steps.every((step) => query.data?.[step.key]) ? (
						<Link
							href="/app/reports/progress"
							className="mt-4 inline-flex text-sm font-semibold text-brand-700 underline"
						>
							Mulai pengisian raport
						</Link>
					) : null}
				</>
			) : null}
		</section>
	);
}
