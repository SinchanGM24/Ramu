import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function ParentBookAccessForm({
	pending,
	onSubmit,
}: {
	pending: boolean;
	onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
	return (
		<Card className="mt-6">
			<form onSubmit={onSubmit} className="space-y-4">
				<p className="text-sm text-[#637065]">
					Masukkan nomor induk dan token yang diberikan sekolah.
				</p>
				<label className="block text-sm font-semibold">
					Nomor induk
					<input
						name="studentNumber"
						required
						maxLength={50}
						className="mt-1 w-full rounded-xl border border-[#dfe3d9] bg-white p-3"
					/>
				</label>
				<label className="block text-sm font-semibold">
					Token akses
					<input
						name="token"
						required
						autoComplete="off"
						className="mt-1 w-full rounded-xl border border-[#dfe3d9] bg-white p-3"
					/>
				</label>
				<Button type="submit" disabled={pending}>
					{pending ? "Memeriksa…" : "Buka buku raport"}
				</Button>
			</form>
		</Card>
	);
}
