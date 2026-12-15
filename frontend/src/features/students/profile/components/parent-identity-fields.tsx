import type { ParentIdentity } from "../types";

export const parentIdentityFields: {
	key: keyof ParentIdentity;
	label: string;
	maxLength: number;
}[] = [
	{ key: "parentName", label: "Nama orang tua/wali", maxLength: 500 },
	{ key: "fatherOccupation", label: "Pekerjaan ayah", maxLength: 120 },
	{ key: "motherOccupation", label: "Pekerjaan ibu", maxLength: 120 },
	{ key: "streetAddress", label: "Alamat rumah", maxLength: 500 },
	{ key: "phone", label: "Telepon orang tua/wali", maxLength: 30 },
	{ key: "village", label: "Desa/kelurahan", maxLength: 120 },
	{ key: "district", label: "Kecamatan", maxLength: 120 },
	{ key: "city", label: "Kabupaten/kota", maxLength: 120 },
	{ key: "province", label: "Provinsi", maxLength: 120 },
];

export function parentNameValue(identity?: ParentIdentity) {
	return (
		identity?.parentName ??
		[identity?.fatherName, identity?.motherName, identity?.guardianName]
			.filter((name) => name?.trim())
			.join(", ")
	);
}

export function ParentIdentityFields({ identity }: { identity?: ParentIdentity }) {
	return (
		<div className="grid gap-4 md:col-span-2 md:grid-cols-2">
			<div className="md:col-span-2">
				<h3 className="text-base font-bold text-brand-950">Data orang tua/wali</h3>
				<p className="mt-1 text-sm text-slate-600">Data ini ditampilkan pada raport murid.</p>
			</div>
			{parentIdentityFields.map(({ key, label, maxLength }) => (
				<label key={key} className="block text-sm font-medium text-[#314137]">
					{label}
					<input
						name={`parent_${key}`}
						maxLength={maxLength}
						defaultValue={
							key === "parentName" ? parentNameValue(identity) : (identity?.[key] ?? "")
						}
						className="mt-1 w-full rounded-xl border border-[#dfe2d6] bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500"
					/>
				</label>
			))}
		</div>
	);
}
