"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { KeyRound, UserRound } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { authSessionQueryOptions } from "@/features/auth/session";

type Profile = { id: string; name: string; email: string; phone: string | null };
const inputClass =
	"w-full rounded-xl border border-[#dfe3d9] bg-[#fffefa] px-3 py-2.5 text-sm text-[#17251b] outline-none transition placeholder:text-[#8b948b] focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

export function ProfilePage() {
	const router = useRouter();
	const queryClient = useQueryClient();
	const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/auth/profile") });
	const session = useQuery(authSessionQueryOptions);
	const mustChangePassword = session.data?.mustChangePassword === true;
	const [message, setMessage] = useState("");
	const [error, setError] = useState("");
	const [saving, setSaving] = useState(false);
	const [sensitiveFieldsUnlocked, setSensitiveFieldsUnlocked] = useState(false);

	useEffect(() => {
		const forcedPasswordChange =
			new URLSearchParams(window.location.search).get("gantiSandi") === "1";
		setSensitiveFieldsUnlocked(forcedPasswordChange);
	}, []);

	async function save(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (saving) return;
		const form = event.currentTarget;
		const data = new FormData(form);
		const password = String(data.get("newAccountPassword") || "");
		const passwordConfirmation = String(data.get("newAccountPasswordConfirmation") || "");
		const currentPassword = String(data.get("currentAccountPassword") || "");
		setMessage("");
		setError("");
		if (password && !currentPassword) {
			setError("Masukkan kata sandi saat ini untuk mengubah kata sandi.");
			return;
		}
		if (password && password !== passwordConfirmation) {
			setError("Konfirmasi kata sandi baru tidak sama.");
			return;
		}
		setSaving(true);
		let saved = false;
		try {
			await api("/auth/profile", {
				method: "PATCH",
				body: JSON.stringify({
					name: data.get("name"),
					phone: data.get("accountPhone") || undefined,
					currentPassword: currentPassword || undefined,
					password: password || undefined,
					passwordConfirmation: passwordConfirmation || undefined,
				}),
			});
			saved = true;
			form.reset();
			await queryClient.cancelQueries({ queryKey: authSessionQueryOptions.queryKey });
			await queryClient.invalidateQueries({
				queryKey: authSessionQueryOptions.queryKey,
				refetchType: "none",
			});
			const updatedSession = await queryClient.fetchQuery({
				...authSessionQueryOptions,
				staleTime: 0,
			});
			if (password && updatedSession.mustChangePassword) {
				setError(
					"Kata sandi tersimpan, tetapi status sesi masih memerlukan penggantian. Muat ulang halaman atau masuk kembali.",
				);
				return;
			}
			setMessage(
				password
					? "Kata sandi berhasil diganti. Anda dapat melanjutkan menggunakan RAMU."
					: "Profil berhasil diperbarui.",
			);
			await profile.refetch();
			if (mustChangePassword && password) {
				router.replace("/app/dashboard");
			}
		} catch (reason) {
			setError(
				saved
					? "Perubahan sudah disimpan, tetapi status sesi belum dapat diperiksa. Muat ulang halaman atau masuk kembali."
					: reason instanceof Error
						? reason.message
						: "Profil tidak dapat diperbarui.",
			);
		} finally {
			setSaving(false);
		}
	}

	return (
		<>
			<PageHeader
				eyebrow="Akun saya"
				title="Profil akun"
				description="Perbarui nama, nomor telepon, atau kata sandi akun yang sedang digunakan."
			/>
			{mustChangePassword && (
				<div
					role="alert"
					className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
				>
					<p className="font-semibold">Kata sandi sementara harus diganti</p>
					<p className="mt-1 leading-6">
						Anda sudah berhasil masuk. Gunakan kata sandi sementara saat ini pada kolom “Kata sandi
						saat ini”, lalu buat kata sandi baru untuk melanjutkan.
					</p>
				</div>
			)}
			<Card className="overflow-hidden p-0">
				<div className="flex items-start gap-3 border-b border-[#e7e7dc] bg-[linear-gradient(112deg,#f4f7ed_0%,#fffdf8_62%,#edf5ec_100%)] px-5 py-5 sm:px-6">
					<span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
						<UserRound size={19} />
					</span>
					<div>
						<h2 className="font-bold text-[#17251b]">Informasi akun</h2>
						<p className="mt-1 text-sm leading-6 text-[#637065]">
							Perbarui informasi yang digunakan untuk mengenali akun Anda.
						</p>
					</div>
				</div>
				<div className="px-5 py-6 sm:px-6">
					{error && (
						<p
							role="alert"
							className="mb-4 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700"
						>
							{error}
						</p>
					)}
					{message && (
						<p
							role="status"
							className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-700"
						>
							{message}
						</p>
					)}
					<form
						key={profile.data?.id || "profile"}
						autoComplete="off"
						onSubmit={save}
						className="space-y-6"
					>
						<div className="grid gap-5 md:grid-cols-2">
							<label className="block text-sm font-semibold text-[#35443a]">
								Nama
								<input
									required
									name="name"
									autoComplete="off"
									defaultValue={profile.data?.name || ""}
									className={`${inputClass} mt-1`}
								/>
							</label>
							<label className="block text-sm font-semibold text-[#35443a]">
								Nomor telepon
								<input
									name="accountPhone"
									type="text"
									inputMode="tel"
									autoComplete="off"
									defaultValue={profile.data?.phone || ""}
									placeholder="08xxxxxxxxxx"
									readOnly={!sensitiveFieldsUnlocked}
									onFocus={() => setSensitiveFieldsUnlocked(true)}
									onPointerDown={() => setSensitiveFieldsUnlocked(true)}
									data-1p-ignore="true"
									data-lpignore="true"
									className={`${inputClass} mt-1`}
								/>
							</label>
							<label className="block text-sm font-semibold text-[#35443a] md:col-span-2">
								Email
								<span className="mt-1 block rounded-xl border border-[#e4e7de] bg-[#f5f7f1] px-3 py-2.5 text-sm font-normal text-[#68746a]">
									{profile.data?.email || "Memuat..."}
								</span>
							</label>
						</div>
						<div className="border-t border-[#e7e9df] pt-5">
							<div className="flex items-start gap-3">
								<span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f0f4ed] text-brand-700">
									<KeyRound size={17} />
								</span>
								<div>
									<h3 className="font-semibold text-[#17251b]">Keamanan akun</h3>
									<p className="mt-1 text-sm leading-6 text-[#68746a]">
										Gunakan minimal 8 karakter, dengan setidaknya satu huruf dan satu angka.
									</p>
								</div>
							</div>
							<div className="mt-4 grid gap-4 md:grid-cols-2">
								<label className="block text-sm font-semibold text-[#35443a]">
									Kata sandi saat ini
									<input
										name="currentAccountPassword"
										type="password"
										autoComplete="off"
										readOnly={!sensitiveFieldsUnlocked}
										onFocus={() => setSensitiveFieldsUnlocked(true)}
										onPointerDown={() => setSensitiveFieldsUnlocked(true)}
										data-1p-ignore="true"
										data-lpignore="true"
										className={`${inputClass} mt-1`}
									/>
								</label>
								<label className="block text-sm font-semibold text-[#35443a]">
									Kata sandi baru
									<input
										name="newAccountPassword"
										minLength={8}
										pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}"
										title="Gunakan minimal 8 karakter dengan setidaknya satu huruf dan satu angka."
										type="password"
										autoComplete="off"
										readOnly={!sensitiveFieldsUnlocked}
										onFocus={() => setSensitiveFieldsUnlocked(true)}
										onPointerDown={() => setSensitiveFieldsUnlocked(true)}
										data-1p-ignore="true"
										data-lpignore="true"
										className={`${inputClass} mt-1`}
									/>
								</label>
								<label className="block text-sm font-semibold text-[#35443a] md:col-span-2">
									Ulangi kata sandi baru
									<input
										name="newAccountPasswordConfirmation"
										minLength={8}
										pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}"
										title="Gunakan minimal 8 karakter dengan setidaknya satu huruf dan satu angka."
										type="password"
										autoComplete="off"
										readOnly={!sensitiveFieldsUnlocked}
										onFocus={() => setSensitiveFieldsUnlocked(true)}
										onPointerDown={() => setSensitiveFieldsUnlocked(true)}
										data-1p-ignore="true"
										data-lpignore="true"
										className={`${inputClass} mt-1`}
									/>
								</label>
							</div>
						</div>
						<div className="flex justify-end border-t border-[#e7e9df] pt-5">
							<Button type="submit" disabled={saving}>
								{saving ? "Menyimpan…" : "Simpan profil"}
							</Button>
						</div>
					</form>
				</div>
			</Card>
		</>
	);
}
