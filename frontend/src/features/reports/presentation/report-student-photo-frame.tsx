export function ReportStudentPhotoFrame({ photoUrl }: { photoUrl?: string | null }) {
	return (
		<div
			className={`mx-auto my-3 h-[40mm] w-[30mm] overflow-hidden bg-white ${photoUrl ? "" : "border border-solid border-black"}`}
			aria-label={photoUrl ? undefined : "Tempat foto murid ukuran 3 kali 4 sentimeter"}
			role={photoUrl ? undefined : "img"}
		>
			{photoUrl ? (
				// Foto privat diakses melalui endpoint yang memakai sesi browser.
				// eslint-disable-next-line @next/next/no-img-element
				<img src={photoUrl} alt="Foto murid" className="h-full w-full object-cover" />
			) : null}
		</div>
	);
}
