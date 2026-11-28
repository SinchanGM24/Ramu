"use client";

import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ReportBookAccessPanel } from "./components/report-book-access-panel";
import { BookDeliveryHistory } from "./components/book-delivery-history";

export function ReportDeliveriesPage({ reportId }: { reportId: string }) {
	return (
		<>
			<PageHeader
				eyebrow="Distribusi raport"
				title="Bagikan buku raport"
				description="Buat token buku, lalu bagikan akses kepada wali melalui WhatsApp."
				action={
					<Link href="/app/reports/publication">
						<Button variant="secondary">Kembali ke publikasi</Button>
					</Link>
				}
			/>
			<ReportBookAccessPanel reportId={reportId} />
			<BookDeliveryHistory reportId={reportId} />
		</>
	);
}
