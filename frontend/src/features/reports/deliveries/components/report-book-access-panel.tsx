"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { AddDeliveryGuardian } from "./add-delivery-guardian";
import type { Recipient } from "../types";

type BookStatus = { studentNumber: string | null; hasToken: boolean; token: string | null };

export function ReportBookAccessPanel({ reportId }: { reportId: string }) {
	const queryClient = useQueryClient();
	const [token, setToken] = useState("");
	const [recipient, setRecipient] = useState("");
	const [confirm, setConfirm] = useState(false);
	const [notice, setNotice] = useState("");
	const status = useQuery({
		queryKey: ["book-access", reportId],
		queryFn: () => api<BookStatus>(`/reports/${reportId}/book-access`),
		staleTime: 0,
		gcTime: 0,
	});
	useEffect(() => {
		setToken(status.data?.token ?? "");
	}, [status.data?.token, reportId]);
	const recipients = useQuery({
		queryKey: ["reports", reportId, "delivery-recipients"],
		queryFn: () => api<Recipient[]>(`/reports/${reportId}/delivery-recipients`),
	});
	const generate = useMutation({
		mutationFn: () =>
			api<{ token: string }>(`/reports/${reportId}/book-access`, { method: "POST" }),
		onSuccess: (data) => {
			setToken(data.token);
			queryClient.setQueryData<BookStatus>(["book-access", reportId], (current) => ({
				studentNumber: current?.studentNumber ?? null,
				hasToken: true,
				token: data.token,
			}));
			setNotice("Token berhasil dibuat dan dapat dilihat kembali di halaman ini.");
			void queryClient.invalidateQueries({ queryKey: ["book-access", reportId] });
		},
		onError: (error) =>
			setNotice(error instanceof Error ? error.message : "Token belum dapat dibuat."),
	});
	const restore = useMutation({
		mutationFn: () =>
			api<{ token: string }>(`/reports/${reportId}/book-access/restore`, {
				method: "POST",
				body: JSON.stringify({ token: token.trim() }),
			}),
		onSuccess: (data) => {
			queryClient.setQueryData<BookStatus>(["book-access", reportId], (current) => ({
				studentNumber: current?.studentNumber ?? null,
				hasToken: true,
				token: data.token,
			}));
			setNotice("Token aktif tersimpan dan dapat dilihat kembali. Akses wali tetap berlaku.");
		},
	});
	async function share() {
		const popup = window.open("", "_blank");
		if (!popup) {
			setNotice("Browser memblokir jendela WhatsApp. Izinkan pop-up, lalu coba lagi.");
			return;
		}
		try {
			const result = await api<{ whatsAppUrl: string }>(`/reports/${reportId}/book-share`, {
				method: "POST",
				body: JSON.stringify({ guardianContactId: recipient, token }),
			});
			popup.location.href = result.whatsAppUrl;
			setNotice("WhatsApp dibuka. Tekan kirim di WhatsApp untuk membagikan akses.");
			void queryClient.invalidateQueries({ queryKey: ["reports", reportId, "deliveries"] });
		} catch (error) {
			popup.close();
			setNotice(error instanceof Error ? error.message : "WhatsApp belum dapat dibuka.");
		}
	}
	return (
		<Card className="mb-5 space-y-4">
			<h2 className="font-bold">Akses buku raport</h2>
			<p className="text-sm text-[#637065]">
				Setiap murid memiliki satu token untuk semua raport yang sudah diterbitkan.
			</p>
			{status.isLoading ? (
				<p>Memuat akses buku…</p>
			) : status.isError ? (
				<p role="alert">Akses buku belum dapat dimuat.</p>
			) : (
				<>
					<p className="text-sm">
						Nomor induk: <strong>{status.data?.studentNumber || "Belum diisi"}</strong>
					</p>
					<Button
						type="button"
						disabled={generate.isPending || !status.data?.studentNumber}
						onClick={() => (status.data?.hasToken ? setConfirm(true) : generate.mutate())}
					>
						{generate.isPending
							? "Membuat token…"
							: status.data?.hasToken
								? "Buat ulang token"
								: "Buat token"}
					</Button>
					<label className="block text-sm font-semibold">
						Token buku
						<input
							className="mt-1 w-full rounded-xl border border-[#dfe3d9] bg-white p-3 font-normal"
							value={token}
							onChange={(event) => setToken(event.target.value)}
							readOnly={Boolean(status.data?.token)}
							autoComplete="off"
							placeholder="Tempel token aktif jika sudah dibuat sebelumnya"
						/>
					</label>
					{status.data?.hasToken && !status.data.token ? (
						<div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
							<p>
								Token lama tidak dapat ditampilkan karena sebelumnya hanya disimpan sebagai kode
								verifikasi. Jika masih memiliki token aktif, tempel di atas lalu simpan agar dapat
								dilihat kembali tanpa mengganti akses wali.
							</p>
							<Button
								type="button"
								variant="secondary"
								className="mt-3"
								disabled={!token.trim() || restore.isPending}
								onClick={() => restore.mutate()}
							>
								{restore.isPending ? "Menyimpan…" : "Simpan token aktif"}
							</Button>
							{restore.error ? (
								<p role="alert" className="mt-2 text-red-700">
									{restore.error instanceof Error
										? restore.error.message
										: "Token belum dapat disimpan."}
								</p>
							) : null}
						</div>
					) : null}
					<Button
						type="button"
						variant="secondary"
						disabled={!token}
						onClick={() => {
							void navigator.clipboard
								.writeText(token)
								.then(() => setNotice("Token berhasil disalin."))
								.catch(() =>
									setNotice("Token tidak dapat disalin. Salin secara manual dari kolom token."),
								);
						}}
					>
						Salin token
					</Button>
					<p className="text-xs text-[#637065]">
						Token aktif dapat dilihat oleh admin sekolah atau guru yang ditugaskan. Membuat ulang
						token akan menonaktifkan akses dan sesi wali sebelumnya.
					</p>
					<label className="block text-sm font-semibold">
						Penerima
						<select
							value={recipient}
							onChange={(event) => setRecipient(event.target.value)}
							className="mt-1 w-full rounded-xl border border-[#dfe3d9] bg-white p-3 font-normal"
						>
							<option value="">Pilih kontak wali</option>
							{recipients.data?.map((item) => (
								<option key={item.id} value={item.id}>
									{item.name} · {item.phone}
								</option>
							))}
						</select>
					</label>
					{recipients.isLoading ? (
						<p role="status" className="text-sm text-slate-600">
							Memuat kontak wali...
						</p>
					) : recipients.isError ? (
						<div role="alert" className="text-sm text-red-700">
							<p>Kontak wali belum dapat dimuat.</p>
							<Button
								type="button"
								variant="secondary"
								className="mt-2"
								onClick={() => void recipients.refetch()}
							>
								Coba lagi
							</Button>
						</div>
					) : !recipients.data?.length ? (
						<p className="text-sm text-[#637065]">
							Belum ada kontak wali penerima. Tambahkan kontak untuk membagikan raport.
						</p>
					) : null}
					<AddDeliveryGuardian
						reportId={reportId}
						onAdded={(id) => {
							if (id) setRecipient(id);
							setNotice(
								id
									? "Kontak wali tersimpan dan dipilih sebagai penerima."
									: "Kontak wali tersimpan. Aktifkan sebagai penerima untuk membagikan raport.",
							);
						}}
					/>
					<Button type="button" disabled={!token || !recipient} onClick={() => void share()}>
						Kirim lewat WhatsApp
					</Button>
				</>
			)}
			{notice ? (
				<p role="status" className="text-sm text-[#35443a]">
					{notice}
				</p>
			) : null}
			<ConfirmationDialog
				open={confirm}
				title="Buat ulang token buku?"
				description="Token dan sesi wali sebelumnya tidak akan berlaku. Bagikan token baru kepada seluruh wali murid ini."
				confirmLabel="Buat ulang token"
				onCancel={() => setConfirm(false)}
				onConfirm={() => {
					setConfirm(false);
					generate.mutate();
				}}
			/>
		</Card>
	);
}
