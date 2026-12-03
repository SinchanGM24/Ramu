"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { ActionErrorNotifications } from "@/components/shared/action-error-notifications";
export function QueryProvider({ children }: { children: React.ReactNode }) {
	const [client] = useState(
		() =>
			new QueryClient({
				defaultOptions: {
					queries: {
						staleTime: 30_000,
						retry: 1,
						refetchOnWindowFocus: false,
					},
				},
			}),
	);
	return (
		<QueryClientProvider client={client}>
			{children}
			<ActionErrorNotifications />
		</QueryClientProvider>
	);
}
