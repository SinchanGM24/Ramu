"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { getRoleLabel } from "@/components/layout/active-account-card";
import { authSessionQueryOptions } from "@/features/auth/session";
import { TutorialCatalog, type CatalogItem } from "./components/tutorial-catalog";
import { SharingGuide } from "./components/sharing-guide";
import { SetupGuide } from "./components/setup-guide";
import { WorkflowGuide } from "./components/workflow-guide";
import { RoleGuide } from "./components/role-guide";
import { roleGuides, setupSteps, sharingSteps } from "./data";
import { lifecycleGuides } from "./lifecycle-data";
import { roleCoverageGuides } from "./role-coverage-data";
import { LifecycleWorkflowGuide } from "./components/lifecycle-workflow-guide";
import { rankTutorialGuides } from "./search";
import type { TutorialStep } from "./types";

function stepText(steps: TutorialStep[]) {
	return steps
		.flatMap((step) => [step.title, step.description ?? "", ...step.instructions])
		.join(" ");
}

function subscribeToHash(callback: () => void) {
	window.addEventListener("hashchange", callback);
	return () => window.removeEventListener("hashchange", callback);
}

function getSelectedGuide() {
	return new URLSearchParams(window.location.hash.slice(1)).get("panduan") || "";
}

function getServerSelectedGuide() {
	return "";
}

export function TutorialPage() {
	const session = useQuery(authSessionQueryOptions);
	const [search, setSearch] = useState("");
	const selectedId = useSyncExternalStore(
		subscribeToHash,
		getSelectedGuide,
		getServerSelectedGuide,
	);
	const role = session.data?.role;
	const canSetup = role === "SCHOOL_ADMIN";
	const canShare = role === "SCHOOL_ADMIN" || role === "TEACHER";
	const allowedRoleGuides = [...roleGuides, ...lifecycleGuides, ...roleCoverageGuides].filter(
		(guide) => role && guide.roles.includes(role),
	);
	useEffect(() => {
		if (!selectedId || search.trim() || !role) return;
		const target = document.getElementById(`tutorial-${selectedId}`);
		if (target instanceof HTMLDetailsElement) {
			target.open = true;
			target.scrollIntoView({ block: "start" });
		}
	}, [selectedId, role, search]);

	if (session.isPending) return <p role="status">Memuat panduan…</p>;
	if (!session.data) return <p role="alert">Masuk ke akun sekolah untuk membuka panduan.</p>;

	const workGuides: CatalogItem[] = [];
	if (canSetup) {
		workGuides.push({
			id: "persiapan-sekolah",
			title: "Siapkan sekolah sampai guru dapat mengisi raport",
			description: "Siapkan tahun ajaran, kelompok, guru, dan murid.",
			searchText: stepText(setupSteps),
			content: <SetupGuide canOpen />,
		});
	}
	for (const guide of allowedRoleGuides) {
		workGuides.push({
			id: guide.id,
			title: guide.title,
			description: guide.description,
			searchText: `${guide.keywords} ${stepText(guide.steps)}`,
			content: <RoleGuide guide={guide} />,
		});
	}
	if (canShare) {
		workGuides.push({
			id: "bagikan-raport",
			title: "Membagikan raport kepada wali",
			description: "Siapkan akses buku raport dan kontak wali.",
			searchText: stepText(sharingSteps),
			content: <SharingGuide canOpen />,
		});
	}
	const workflowGuides: CatalogItem[] = [];
	{
		workflowGuides.push({
			id: "alur-raport",
			title: "Dari pengisian sampai publikasi",
			description: "Ikuti perjalanan raport dari guru ke Kepala Sekolah dan Admin Sekolah.",
			content: (
				<WorkflowGuide
					showSharing={canShare}
					onShowSharing={() => {
						setSearch("");
						window.requestAnimationFrame(() => {
							const target = document.getElementById("tutorial-bagikan-raport");
							if (target instanceof HTMLDetailsElement) {
								target.open = true;
								target.scrollIntoView({ block: "start" });
							}
						});
					}}
				/>
			),
		});
	}
	{
		workflowGuides.push({
			id: "alur-perpindahan-kelulusan",
			title: "Alur perpindahan dan kelulusan murid",
			description: "Ikuti pengajuan guru, keputusan Kepala Sekolah, dan tindakan Admin Sekolah.",
			content: <LifecycleWorkflowGuide />,
		});
	}

	return (
		<>
			<PageHeader
				title="Panduan RAMU"
				description={`Panduan untuk ${getRoleLabel(session.data.role)}. Pilih pekerjaan atau ikuti alur kerja raport.`}
			/>
			<TutorialCatalog
				search={search}
				onSearchChange={setSearch}
				workGuides={rankTutorialGuides(workGuides, search)}
				workflowGuides={rankTutorialGuides(workflowGuides, search)}
			/>
		</>
	);
}
