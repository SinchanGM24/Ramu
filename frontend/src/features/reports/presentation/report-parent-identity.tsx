import {
	parentIdentityFields,
	parentNameValue,
} from "@/features/students/profile/components/parent-identity-fields";
import type { ParentIdentity } from "@/features/students/profile/types";

export function ReportParentIdentity({ identity }: { identity?: ParentIdentity }) {
	identity = identity ? { ...identity, parentName: parentNameValue(identity) } : identity;
	const fields = parentIdentityFields.filter(({ key }) => identity?.[key]?.trim());
	if (!fields.length) return null;
	return (
		<div className="mt-3 text-sm">
			<p className="font-semibold">Data orang tua/wali</p>
			<dl>
				{fields.map(({ key, label }) => (
					<div key={key}>
						<dt className="inline">{label}: </dt>
						<dd className="inline">{identity?.[key]}</dd>
					</div>
				))}
			</dl>
		</div>
	);
}
