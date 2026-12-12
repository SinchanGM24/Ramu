"use client";

import { useQuery } from "@tanstack/react-query";
import { authSessionQueryOptions } from "@/features/auth/session";
import { AcademicFeedback } from "./components/academic-feedback";
import { AcademicHeader } from "./components/academic-header";
import { TerminologySetting } from "./components/terminology-setting";
import { ActiveYearCard } from "./components/active-year-card";
import { ClassFormModal } from "./components/class-form-modal";
import { ClassManagementDialog } from "./components/class-management-dialog";
import { ClassTable } from "./components/class-table";
import { YearFormModal } from "./components/year-form-modal";
import { YearSwitchModal } from "./components/year-switch-modal";
import { useAcademicPage } from "./hooks/use-academic-page";

export function AcademicPage() {
	const page = useAcademicPage();
	const session = useQuery(authSessionQueryOptions);
	const canManage = session.data?.role === "SCHOOL_ADMIN";
	const activeYear = page.years.activeYear;

	return (
		<>
			<AcademicHeader canManage={canManage} onAddYear={() => page.setYearFormOpen(true)} />
			<TerminologySetting />
			<AcademicFeedback error={page.error} notice={page.notice} />
			<ActiveYearCard
				canManage={canManage}
				activeYear={activeYear}
				activeSemesterName={page.semesters.data?.find((semester) => semester.is_active)?.name}
				onCreate={() => page.setYearFormOpen(true)}
				onChange={() => page.setYearSwitchOpen(true)}
			/>
			<ClassTable
				canManage={canManage}
				periods={page.periods.data}
				activeYearName={activeYear?.name}
				hasActiveYear={Boolean(activeYear)}
				onAdd={() => page.setClassFormOpen(true)}
				onManage={page.setManagedPeriod}
			/>
			{canManage && page.isYearFormOpen && (
				<YearFormModal onClose={() => page.setYearFormOpen(false)} onSubmit={page.submitYear} />
			)}
			{canManage && page.isClassFormOpen && activeYear && (
				<ClassFormModal
					yearName={activeYear.name}
					onClose={() => page.setClassFormOpen(false)}
					onSubmit={page.submitClass}
				/>
			)}
			{canManage && page.isYearSwitchOpen && (
				<YearSwitchModal
					years={page.years.data || []}
					semesters={page.semesters.data || []}
					activeId={activeYear?.id}
					activeSemesterId={page.semesters.data?.find((semester) => semester.is_active)?.id}
					onActivate={page.activateYear}
					onClose={() => page.setYearSwitchOpen(false)}
				/>
			)}
			{canManage && page.managedPeriod && (
				<ClassManagementDialog
					period={page.managedPeriod}
					onClose={() => page.setManagedPeriod(null)}
				/>
			)}
		</>
	);
}
