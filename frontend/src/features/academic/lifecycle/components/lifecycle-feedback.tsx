export function LifecycleFeedback({ error }: { error: string }) {
	return (
		<>{error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}</>
	);
}
