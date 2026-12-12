import type { ReactNode } from "react";
import { BookOpen, ChevronDown, PlayCircle, Search } from "lucide-react";

export type CatalogItem = {
	id: string;
	title: string;
	description: string;
	searchText?: string;
	content: ReactNode;
};

type TutorialCatalogProps = {
	search: string;
	onSearchChange: (value: string) => void;
	workGuides: CatalogItem[];
	workflowGuides: CatalogItem[];
};

export function TutorialCatalog({
	search,
	onSearchChange,
	workGuides,
	workflowGuides,
}: TutorialCatalogProps) {
	return (
		<>
			<div className="mb-7 max-w-xl">
				<label
					htmlFor="tutorial-search"
					className="mb-2 block text-sm font-semibold text-brand-950"
				>
					Cari panduan
				</label>
				<div className="relative">
					<Search aria-hidden="true" className="absolute left-3 top-3.5 size-4 text-[#6d7b70]" />
					<input
						id="tutorial-search"
						type="search"
						value={search}
						onChange={(event) => onSearchChange(event.target.value)}
						placeholder="Contoh: cara kirim rapor ke orang tua"
						className="w-full rounded-xl border border-[#dfe3d9] bg-white py-3 pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-500"
					/>
				</div>
				<p className="mt-2 text-xs leading-5 text-[#637065]">
					Tulis pertanyaan atau pekerjaan yang ingin dilakukan.
				</p>
			</div>
			{!workGuides.length && !workflowGuides.length ? (
				<p className="rounded-xl bg-white p-5 text-sm text-[#526358]">
					Panduan tidak ditemukan. Coba gunakan kata lain atau sebutkan pekerjaan yang ingin
					dilakukan.
				</p>
			) : (
				<div className="space-y-4">
					<WorkGuideSection items={workGuides} />
					<CatalogSection
						title="Alur kerja terpadu"
						description="Ikuti proses raport yang melibatkan beberapa peran."
						items={workflowGuides}
					/>
				</div>
			)}
		</>
	);
}

function WorkGuideSection({ items }: { items: CatalogItem[] }) {
	if (!items.length) return null;
	return (
		<section
			aria-labelledby="work-guides-title"
			className="rounded-2xl border border-[#dfe6db] bg-[#fffefa]"
		>
			<div className="flex items-center gap-4 p-5 sm:p-6">
				<BookOpen size={22} aria-hidden="true" className="shrink-0 text-brand-700" />
				<div className="min-w-0 flex-1">
					<h2 id="work-guides-title" className="font-bold text-brand-950">
						Panduan pekerjaan
					</h2>
					<p className="mt-1 text-sm leading-6 text-[#526358]">
						Langkah dan gambar untuk menyelesaikan pekerjaan.
					</p>
				</div>
				<span className="shrink-0 text-xs text-[#637065]">{items.length} panduan</span>
			</div>
			<CatalogList items={items} />
		</section>
	);
}

function CatalogSection({
	title,
	description,
	items,
}: {
	title: string;
	description: string;
	items: CatalogItem[];
}) {
	if (!items.length) return null;
	return (
		<section className="rounded-2xl border border-[#dfe6db] bg-[#fffefa]">
			<div className="flex items-center gap-4 p-5 sm:p-6">
				<PlayCircle size={22} aria-hidden="true" className="shrink-0 text-brand-700" />
				<div className="min-w-0 flex-1">
					<h2 className="font-bold text-brand-950">{title}</h2>
					<p className="mt-1 text-sm leading-6 text-[#526358]">{description}</p>
				</div>
				<span className="shrink-0 text-xs text-[#637065]">{items.length} panduan</span>
			</div>
			<CatalogList items={items} />
		</section>
	);
}

function CatalogList({ items }: { items: CatalogItem[] }) {
	return (
		<ul className="border-t border-[#e7e9df] px-5 sm:px-6">
			{items.map((item) => (
				<li key={item.id} className="border-b border-[#e7e9df] last:border-0">
					<details id={`tutorial-${item.id}`} className="group scroll-mt-6">
						<summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-4 text-left marker:content-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 [&::-webkit-details-marker]:hidden">
							<span className="min-w-0 flex-1">
								<span className="block text-sm font-semibold text-brand-950">{item.title}</span>
								<span className="mt-1 block text-sm leading-6 text-[#637065]">
									{item.description}
								</span>
							</span>
							<ChevronDown
								size={18}
								aria-hidden="true"
								className="shrink-0 text-brand-700 transition-transform group-open:rotate-180"
							/>
						</summary>
						{item.content}
					</details>
				</li>
			))}
		</ul>
	);
}
