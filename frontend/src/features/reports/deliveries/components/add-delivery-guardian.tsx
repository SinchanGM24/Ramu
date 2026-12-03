import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserRoundPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GuardianDialog } from "@/features/students/profile/components/guardian-dialog";
import { api } from "@/lib/api";

export function AddDeliveryGuardian({
	reportId,
	onAdded,
}: {
	reportId: string;
	onAdded: (id: string | null) => void;
}) {
	const [open, setOpen] = useState(false);
	const queryClient = useQueryClient();
	const context = useQuery({
		queryKey: ["reports", reportId, "delivery-context"],
		queryFn: () => api<{ studentId: string }>(`/reports/${reportId}/delivery-context`),
		enabled: open,
	});
	const save = useMutation({
		mutationFn: (body: unknown) =>
			api<{ id: string; is_delivery_recipient: boolean }>(
				`/students/${context.data!.studentId}/guardians`,
				{ method: "POST", body: JSON.stringify(body) },
			),
		onSuccess: async (guardian) => {
			await queryClient.invalidateQueries({
				queryKey: ["reports", reportId, "delivery-recipients"],
			});
			void queryClient.invalidateQueries({ queryKey: ["student", context.data?.studentId] });
			onAdded(guardian.is_delivery_recipient ? guardian.id : null);
			setOpen(false);
		},
	});
	return (
		<div>
			<Button
				type="button"
				variant="secondary"
				onClick={() => {
					save.reset();
					setOpen(true);
				}}
			>
				<UserRoundPlus className="size-4" aria-hidden="true" />
				Tambah kontak wali
			</Button>
			{open && context.isLoading ? (
				<p role="status" className="mt-2 text-sm text-slate-600">
					Menyiapkan data murid...
				</p>
			) : null}
			{open && context.isError ? (
				<div role="alert" className="mt-2 text-sm text-red-700">
					<p>Data murid belum dapat dimuat.</p>
					<Button
						type="button"
						variant="secondary"
						className="mt-2"
						onClick={() => void context.refetch()}
					>
						Coba lagi
					</Button>
				</div>
			) : null}
			{open && context.data ? (
				<GuardianDialog
					guardian={null}
					pending={save.isPending}
					error={save.error instanceof Error ? save.error.message : undefined}
					onClose={() => {
						if (!save.isPending) setOpen(false);
					}}
					onSubmit={(body) => save.mutate(body)}
				/>
			) : null}
		</div>
	);
}
