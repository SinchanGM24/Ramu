type Guardian = { name?: string | null; relationship?: string | null };

export function ReportGuardians({ guardians }: { guardians?: Guardian[] }) {
	const named = guardians?.filter((guardian) => guardian.name?.trim()) ?? [];
	if (!named.length) return null;

	return (
		<div className="mt-2 text-sm">
			<p className="font-semibold">Nama orang tua/wali</p>
			<ul className="mt-1 space-y-1">
				{named.map((guardian, index) => (
					<li key={`${guardian.name}-${guardian.relationship}-${index}`}>
						{guardian.name?.trim()}
						{guardian.relationship?.trim() ? ` (${guardian.relationship.trim()})` : null}
					</li>
				))}
			</ul>
		</div>
	);
}
