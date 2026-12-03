"use client";

import { useEffect, useState } from "react";
import { CircleAlert, X } from "lucide-react";
import { ACTION_ERROR_EVENT } from "@/lib/action-notifications";

type Notification = { id: number; message: string };
let nextId = 0;

export function ActionErrorNotifications() {
	const [items, setItems] = useState<Notification[]>([]);
	useEffect(() => {
		function handleError(event: Event) {
			const message = (event as CustomEvent<unknown>).detail;
			if (typeof message !== "string" || !message.trim()) return;
			setItems((current) =>
				[...current.filter((item) => item.message !== message), { id: ++nextId, message }].slice(
					-4,
				),
			);
		}
		window.addEventListener(ACTION_ERROR_EVENT, handleError);
		return () => window.removeEventListener(ACTION_ERROR_EVENT, handleError);
	}, []);
	return (
		<div
			className="pointer-events-none fixed inset-x-4 top-4 z-[100] ml-auto flex max-h-[calc(100dvh-2rem)] max-w-md flex-col gap-3 overflow-y-auto print:hidden"
			aria-label="Pemberitahuan tindakan"
		>
			{items.map((item) => (
				<div
					key={item.id}
					role="alert"
					className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-red-200 bg-white p-4 text-red-950 shadow-xl"
				>
					<CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-red-600" />
					<div className="min-w-0 flex-1">
						<p className="text-sm font-bold">Tindakan belum berhasil</p>
						<p className="mt-1 break-words text-sm leading-5 text-red-800">{item.message}</p>
					</div>
					<button
						type="button"
						aria-label="Tutup pemberitahuan"
						onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
						className="rounded-lg p-1 text-red-700 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-700"
					>
						<X aria-hidden="true" className="size-5" />
					</button>
				</div>
			))}
		</div>
	);
}
