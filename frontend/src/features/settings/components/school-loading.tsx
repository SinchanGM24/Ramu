import styles from "./school-loading.module.css";

export function SchoolLoading() {
	return (
		<div
			role="status"
			aria-live="polite"
			className="flex min-h-screen items-center justify-center px-6 py-12 text-center"
		>
			<div className="flex max-w-xs flex-col items-center">
				<div aria-hidden="true" className="relative h-44 w-48">
					<svg
						viewBox="0 0 120 120"
						className={`absolute left-1/2 top-0 h-28 w-28 -translate-x-1/2 ${styles.wreath}`}
						fill="none"
					>
						<circle
							cx="60"
							cy="60"
							r="42"
							stroke="#9abd9d"
							strokeWidth="1.5"
							strokeDasharray="2 5"
						/>
						<path
							d="M60 18a42 42 0 0 1 42 42M60 102a42 42 0 0 1-42-42"
							stroke="#477d56"
							strokeWidth="2"
							strokeLinecap="round"
						/>
						<g fill="#77a77b" stroke="#477d56" strokeWidth="1" strokeLinejoin="round">
							<path d="M60 18c-2-8 3-12 8-13 1 7-2 12-8 13Z" />
							<path d="M86 27c4-8 10-8 14-6-3 6-8 9-14 6Z" />
							<path d="M102 60c8-2 12 3 13 8-7 1-12-2-13-8Z" />
							<path d="M93 86c8 4 8 10 6 14-6-3-9-8-6-14Z" />
							<path d="M60 102c2 8-3 12-8 13-1-7 2-12 8-13Z" />
							<path d="M34 93c-4 8-10 8-14 6 3-6 8-9 14-6Z" />
							<path d="M18 60C10 62 6 57 5 52c7-1 12 2 13 8Z" />
							<path d="M27 34c-8-4-8-10-6-14 6 3 9 8 6 14Z" />
						</g>
						<g fill="#d6ad69">
							<circle cx="38" cy="21" r="2.5" />
							<circle cx="99" cy="40" r="2.5" />
							<circle cx="82" cy="99" r="2.5" />
							<circle cx="21" cy="80" r="2.5" />
						</g>
					</svg>
					<svg viewBox="0 0 192 90" className="absolute bottom-0 left-0 w-full" fill="none">
						<ellipse cx="96" cy="80" rx="70" ry="7" fill="#dce7d8" />
						<path
							d="M16 24c28-8 55-6 80 10 25-16 52-18 80-10v45c-28-7-55-5-80 10-25-15-52-17-80-10V24Z"
							fill="#285c3d"
						/>
						<path
							d="M21 18c28-8 51-5 75 11 24-16 47-19 75-11v44c-28-7-51-4-75 12-24-16-47-19-75-12V18Z"
							fill="#fffdf8"
							stroke="#477d56"
							strokeWidth="2"
							strokeLinejoin="round"
						/>
						<path
							d="M96 29v45M31 29c20-4 38-1 54 8M31 39c20-4 38-1 54 8M31 49c20-4 38-1 54 8M161 29c-20-4-38-1-54 8M161 39c-20-4-38-1-54 8M161 49c-20-4-38-1-54 8"
							stroke="#c3d4c1"
							strokeWidth="1.5"
							strokeLinecap="round"
						/>
					</svg>
				</div>
				<p className="mt-5 text-base font-semibold text-brand-900">Memuat pengaturan sekolah…</p>
				<p className="mt-1 text-sm text-[#647066]">Mohon tunggu sebentar.</p>
			</div>
		</div>
	);
}
