import { ReactNode } from "react";
import { DesktopSidebar } from "./desktop-sidebar";
import { MobileNavigation } from "./mobile-navigation";
import { SchoolTimeZoneProvider } from "@/features/settings/school-time-zone";
export function AppShell({ children }: { children: ReactNode }) {
	return (
		<SchoolTimeZoneProvider>
			<DesktopSidebar />
			<MobileNavigation />
			<main
				id="konten-utama"
				className="min-h-screen bg-[#f8f5ed] px-4 py-6 pb-24 sm:px-7 lg:ml-72 lg:px-10 lg:py-10 lg:pb-10 print:ml-0 print:min-h-0 print:bg-white print:p-0"
			>
				<div className="mx-auto w-full max-w-7xl">{children}</div>
			</main>
		</SchoolTimeZoneProvider>
	);
}
