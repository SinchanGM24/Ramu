"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toCanvas } from "qrcode";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

type Setup = { pending: string; manualKey: string; provisioningUri: string };
type Device = { id: string; label: string; created_at: string };
const field =
	"mt-1 w-full rounded-lg border border-[#dcc5b5] bg-white px-3 py-2 text-sm text-[#3c2a20]";

export function PlatformAuthenticatorSettings() {
	const client = useQueryClient();
	const status = useQuery({
		queryKey: ["platform-authenticator"],
		queryFn: () => api<{ enabled: boolean; configured: boolean }>("/platform/authenticator"),
		retry: false,
	});
	const devices = useQuery({
		queryKey: ["platform-devices"],
		queryFn: () => api<Device[]>("/platform/authenticator/devices"),
		enabled: status.data?.enabled === true,
	});
	const [setup, setSetup] = useState<Setup>();
	const [codes, setCodes] = useState<string[]>();
	const [error, setError] = useState("");
	const [message, setMessage] = useState("");
	const [pending, setPending] = useState(false);
	const canvas = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		if (setup && canvas.current)
			void toCanvas(canvas.current, setup.provisioningUri, { width: 200, margin: 2 }).catch(() =>
				setError("QR tidak dapat dibuat. Gunakan kunci manual."),
			);
	}, [setup]);
	async function start(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setPending(true);
		setError("");
		setMessage("");
		try {
			const data = new FormData(event.currentTarget);
			setSetup(
				await api<Setup>("/platform/authenticator/start", {
					method: "POST",
					body: JSON.stringify({ password: data.get("password") }),
				}),
			);
		} catch (reason) {
			setError(reason instanceof Error ? reason.message : "Penyiapan gagal.");
		} finally {
			setPending(false);
		}
	}
	async function confirm(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!setup) return;
		setPending(true);
		setError("");
		try {
			const data = new FormData(event.currentTarget);
			const result = await api<{ recoveryCodes: string[]; trustedDevice: boolean }>(
				"/platform/authenticator/confirm",
				{
					method: "POST",
					body: JSON.stringify({ pending: setup.pending, code: data.get("code") }),
				},
			);
			setSetup(undefined);
			setCodes(result.recoveryCodes);
			if (!result.trustedDevice)
				setMessage(
					"Browser ini belum tersimpan sebagai tepercaya. Anda dapat mempercayainya saat masuk berikutnya.",
				);
			await client.invalidateQueries({ queryKey: ["platform-authenticator"] });
		} catch (reason) {
			setError(reason instanceof Error ? reason.message : "Aktivasi gagal.");
		} finally {
			setPending(false);
		}
	}
	async function disable(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setPending(true);
		setError("");
		setMessage("");
		try {
			const data = new FormData(event.currentTarget);
			await api("/platform/authenticator/disable", {
				method: "POST",
				body: JSON.stringify({ password: data.get("password"), code: data.get("code") }),
			});
			setCodes(undefined);
			setMessage("Autentikator dinonaktifkan dan semua perangkat tepercaya dicabut.");
			await client.invalidateQueries({ queryKey: ["platform-authenticator"] });
			await client.invalidateQueries({ queryKey: ["platform-devices"] });
		} catch (reason) {
			setError(reason instanceof Error ? reason.message : "Penonaktifan gagal.");
		} finally {
			setPending(false);
		}
	}
	async function revoke(id: string) {
		setPending(true);
		setError("");
		try {
			await api(`/platform/authenticator/devices/${id}/revoke`, { method: "POST" });
			await client.invalidateQueries({ queryKey: ["platform-devices"] });
			setMessage("Perangkat berhasil dicabut.");
		} catch (reason) {
			setError(reason instanceof Error ? reason.message : "Perangkat tidak dapat dicabut.");
		} finally {
			setPending(false);
		}
	}
	return (
		<Card className="mt-6 border-[#dfcdbf] bg-[#fffaf6] shadow-none">
			<h2 className="font-bold text-[#4e3428]">Verifikasi dua langkah</h2>
			<p className="mt-1 text-sm text-[#745d51]">
				Gunakan aplikasi autentikator untuk melindungi login pada browser yang belum tepercaya.
			</p>
			{error ? (
				<p role="alert" className="mt-4 text-sm text-red-700">
					{error}
				</p>
			) : null}
			{message ? (
				<p role="status" className="mt-4 text-sm text-green-700">
					{message}
				</p>
			) : null}
			{status.isLoading ? (
				<p className="mt-4 text-sm">Memuat pengaturan…</p>
			) : status.isError ? (
				<p className="mt-4 text-sm text-red-700">Pengaturan tidak dapat dimuat.</p>
			) : !status.data?.configured ? (
				<p className="mt-4 text-sm text-red-700">
					Autentikator belum tersedia karena kunci keamanan belum dikonfigurasi.
				</p>
			) : null}
			{codes ? (
				<div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4">
					<p className="font-semibold">Simpan kode pemulihan</p>
					<p className="mt-1 text-sm">
						Setiap kode hanya dapat digunakan sekali. Kode ini tidak akan ditampilkan lagi.
					</p>
					<ul className="mt-3 grid gap-1 font-mono text-xs sm:grid-cols-2">
						{codes.map((code) => (
							<li key={code}>{code}</li>
						))}
					</ul>
					<Button
						type="button"
						variant="secondary"
						className="mt-4"
						onClick={() => setCodes(undefined)}
					>
						Saya sudah menyimpan kode
					</Button>
				</div>
			) : null}
			{status.data?.configured && !status.data.enabled && !setup ? (
				<form onSubmit={start} className="mt-4 max-w-md space-y-3">
					<label className="block text-sm font-semibold">
						Kata sandi saat ini
						<input
							required
							name="password"
							type="password"
							autoComplete="current-password"
							className={field}
						/>
					</label>
					<Button disabled={pending}>Siapkan autentikator</Button>
				</form>
			) : null}
			{setup ? (
				<form onSubmit={confirm} className="mt-4 space-y-3">
					<p className="text-sm">
						Pindai QR dengan aplikasi autentikator atau masukkan kunci secara manual. Jangan bagikan
						QR atau kunci ini kepada orang lain.
					</p>
					<canvas ref={canvas} aria-label="QR penyiapan autentikator" />
					<p className="break-all font-mono text-sm">{setup.manualKey}</p>
					<label className="block max-w-sm text-sm font-semibold">
						Kode enam angka
						<input
							required
							name="code"
							inputMode="numeric"
							pattern="[0-9]{6}"
							maxLength={6}
							className={field}
						/>
					</label>
					<div className="flex gap-2">
						<Button disabled={pending}>Aktifkan</Button>
						<Button
							type="button"
							variant="secondary"
							disabled={pending}
							onClick={() => setSetup(undefined)}
						>
							Batal
						</Button>
					</div>
				</form>
			) : null}
			{status.data?.enabled && !codes ? (
				<>
					<p className="mt-4 text-sm font-semibold text-green-700">Autentikator aktif</p>
					<form onSubmit={disable} className="mt-3 max-w-md space-y-3">
						<label className="block text-sm font-semibold">
							Kata sandi saat ini
							<input
								required
								name="password"
								type="password"
								autoComplete="current-password"
								className={field}
							/>
						</label>
						<label className="block text-sm font-semibold">
							Kode autentikator atau kode pemulihan
							<input required name="code" className={field} />
						</label>
						<Button variant="secondary" disabled={pending}>
							Nonaktifkan autentikator
						</Button>
					</form>
					<section className="mt-6 border-t border-[#ead9cc] pt-4">
						<h3 className="font-semibold">Browser tepercaya</h3>
						<p className="mt-1 text-sm text-[#745d51]">
							Cabut browser yang tidak lagi digunakan. Browser tersebut akan diminta kode saat login
							berikutnya.
						</p>
						{devices.isLoading ? (
							<p className="mt-3 text-sm">Memuat browser…</p>
						) : devices.isError ? (
							<p className="mt-3 text-sm text-red-700">Daftar browser tidak dapat dimuat.</p>
						) : devices.data?.length ? (
							<ul className="mt-3 divide-y divide-[#ead9cc]">
								{devices.data.map((device) => (
									<li
										key={device.id}
										className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
									>
										<div>
											<p className="break-all">{device.label}</p>
											<p className="text-xs text-slate-500">
												Ditambahkan{" "}
												{new Intl.DateTimeFormat("id-ID", {
													dateStyle: "medium",
													timeStyle: "short",
												}).format(new Date(device.created_at))}
											</p>
										</div>
										<Button
											type="button"
											variant="secondary"
											disabled={pending}
											onClick={() => void revoke(device.id)}
										>
											Cabut
										</Button>
									</li>
								))}
							</ul>
						) : (
							<p className="mt-3 text-sm">Belum ada browser tepercaya.</p>
						)}
					</section>
				</>
			) : null}
		</Card>
	);
}
