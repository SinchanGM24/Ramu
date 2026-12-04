import { useAcademicTerminology } from "@/features/academic/terminology";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { ModalDialog } from "@/components/shared/modal-dialog";

const inputClass =
	"w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

export function ClassFormModal({
	yearName,
	onClose,
	onSubmit,
}: {
	yearName: string;
	onClose: () => void;
	onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
	const { term } = useAcademicTerminology();
	const [ageError, setAgeError] = useState("");
	function submit(event: FormEvent<HTMLFormElement>) {
		const data = new FormData(event.currentTarget);
		const min = String(data.get("ageMin") ?? "");
		const max = String(data.get("ageMax") ?? "");
		if ((min === "") !== (max === "") || (min !== "" && Number(min) > Number(max))) {
			event.preventDefault();
			setAgeError("Isi kedua batas rentang usia dengan urutan yang sesuai.");
			return;
		}
		setAgeError("");
		onSubmit(event);
	}
	return (
		<ModalDialog
			title={term("Tambah kelas")}
			description={`${term("Kelas akan tersedia pada tahun ajaran")} ${yearName}.`}
			onClose={onClose}
			labelledBy="class-create-title"
			contentClassName="mx-auto my-8 w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl"
			bodyClassName="mt-5"
			closeOnEscape
			closeOnBackdrop
		>
			<form onSubmit={submit} className="space-y-4">
				<label className="block text-sm font-semibold text-slate-700">
					{term("Nama kelas")}
					<span className="mt-1.5 block">
						<input
							required
							name="name"
							placeholder={term("Kelas Apel")}
							className={inputClass}
							autoFocus
						/>
					</span>
				</label>
				<fieldset>
					<legend className="text-sm font-semibold text-slate-700">Rentang usia (opsional)</legend>
					<div className="mt-2 grid grid-cols-2 gap-3">
						<label className="text-sm">
							Usia minimum (tahun)
							<input
								name="ageMin"
								type="number"
								min="0"
								max="18"
								step="1"
								className={`${inputClass} mt-1`}
							/>
						</label>
						<label className="text-sm">
							Usia maksimum (tahun)
							<input
								name="ageMax"
								type="number"
								min="0"
								max="18"
								step="1"
								className={`${inputClass} mt-1`}
							/>
						</label>
					</div>
				</fieldset>
				{ageError ? (
					<p role="alert" className="text-sm text-red-700">
						{ageError}
					</p>
				) : null}
				<div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
					<Button type="button" variant="ghost" onClick={onClose}>
						Batal
					</Button>
					<Button type="submit">{term("Simpan kelas")}</Button>
				</div>
			</form>
		</ModalDialog>
	);
}
