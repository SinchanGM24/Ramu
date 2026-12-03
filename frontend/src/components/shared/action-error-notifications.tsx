"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { ACTION_ERROR_EVENT, ACTION_SUCCESS_EVENT } from "@/lib/action-notifications";

type Notification = { id: number; message: string; tone: "error" | "success" };
let nextId = 0;

export function ActionErrorNotifications() {
	const [items, setItems] = useState<Notification[]>([]);
	useEffect(() => {
		function addNotification(event: Event, tone: Notification["tone"]) {
			const message = (event as CustomEvent<unknown>).detail;
			if (typeof message !== "string" || !message.trim()) return;
			setItems((current) =>
				[
					...current.filter((item) => item.message !== message || item.tone !== tone),
					{ id: ++nextId, message, tone },
				].slice(-4),
			);
		}
		const handleError = (event: Event) => addNotification(event, "error");
		const handleSuccess = (event: Event) => addNotification(event, "success");
		window.addEventListener(ACTION_ERROR_EVENT, handleError);
		window.addEventListener(ACTION_SUCCESS_EVENT, handleSuccess);
		return () => {
			window.removeEventListener(ACTION_ERROR_EVENT, handleError);
			window.removeEventListener(ACTION_SUCCESS_EVENT, handleSuccess);
		};
	}, []);
	return (
		<div
			className="pointer-events-none fixed inset-x-4 top-4 z-[100] ml-auto flex max-h-[calc(100dvh-2rem)] max-w-md flex-col gap-3 overflow-y-auto print:hidden"
			aria-label="Pemberitahuan tindakan"
		>
			{items.map((item) => (
				<div
					key={item.id}
					role={item.tone === "error" ? "alert" : "status"}
					className={`pointer-events-auto flex items-start gap-3 rounded-2xl border bg-white p-4 shadow-xl ${item.tone === "error" ? "border-red-200 text-red-950" : "border-emerald-200 text-emerald-950"}`}
				>
					{item.tone === "error" ? (
						<CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-red-600" />
					) : (
						<CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-emerald-700" />
					)}
					<div className="min-w-0 flex-1">
						<p className="text-sm font-bold">
							{item.tone === "error" ? "Tindakan belum berhasil" : "Tindakan berhasil"}
						</p>
						<p
							className={`mt-1 break-words text-sm leading-5 ${item.tone === "error" ? "text-red-800" : "text-emerald-800"}`}
						>
							{item.message}
						</p>
					</div>
					<button
						type="button"
						aria-label="Tutup pemberitahuan"
						onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
						className={`rounded-lg p-1 focus-visible:outline focus-visible:outline-2 ${item.tone === "error" ? "text-red-700 hover:bg-red-50 focus-visible:outline-red-700" : "text-emerald-700 hover:bg-emerald-50 focus-visible:outline-emerald-700"}`}
					>
						<X aria-hidden="true" className="size-5" />
					</button>
				</div>
			))}
		</div>
	);
}
