import { PublishedReportRoute } from "@/features/reports/published-report-route";

export function generateStaticParams() {
	return [{ id: "demo-report" }];
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	return <PublishedReportRoute id={id} />;
}
