import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { isStaleError } from "#/api/api";
import type { CustomerInvoiceDetail } from "#/api/customer-invoice-api";
import { LoadError } from "#/components/common/load-error";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog";
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import {
	type AllocationDrafts,
	allocationError,
	allocationInputs,
	allocationRows,
	mergeOpenDocs,
} from "#/features/customer-receipts/allocations";
import { AllocationPicker } from "#/features/customer-receipts/components/allocation-picker";
import { openReceivablesQueryOptions } from "#/features/receivables/queries";
import { formatMoney } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import { useCustomerInvoiceMutations } from "../hooks";

export function CiSettleDialog({
	invoice,
	open,
	onOpenChange,
}: {
	invoice: CustomerInvoiceDetail;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const [base] = useState(invoice);
	const [drafts, setDrafts] = useState<AllocationDrafts>({});
	const { settle } = useCustomerInvoiceMutations(invoice.id);
	const docs = useQuery({
		...openReceivablesQueryOptions(base.customer.id, base.currency),
		refetchOnMount: "always",
	});
	const available = base.unapplied_amount ?? "0";
	const rows = mergeOpenDocs(docs.data?.items ?? []);
	const problem = allocationError(
		allocationRows(rows, drafts),
		drafts,
		available,
	);
	const empty = allocationInputs(drafts).length === 0;

	const submit = async () => {
		try {
			await runAction(
				() =>
					settle.mutateAsync({
						revision: base.revision,
						input: allocationInputs(drafts),
					}),
				"Đã cấn trừ phần dư",
			);
			onOpenChange(false);
		} catch (error) {
			if (isStaleError(error)) onOpenChange(false);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!settle.isPending) onOpenChange(next);
			}}
		>
			<DialogContent className="sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Cấn trừ phần dư điều chỉnh giảm</DialogTitle>
					<DialogDescription>
						Còn dư {formatMoney(available, base.currency)}. Cấn trừ vào chứng từ
						nợ đã ghi sổ của {base.customer.name}; khoản cấn trừ chỉ cộng thêm,
						không sửa lại.
					</DialogDescription>
				</DialogHeader>
				<div className="-mx-1 max-h-[65vh] overflow-y-auto px-1 py-1">
					{docs.isPending ? (
						<Skeleton className="h-32 w-full rounded-2xl" />
					) : !docs.data ? (
						<LoadError
							error={docs.error}
							fallback="Không tải được chứng từ còn nợ"
							onRetry={() => docs.refetch()}
						/>
					) : (
						<AllocationPicker
							invoices={rows}
							truncated={docs.data.pagination.total > docs.data.items.length}
							currency={base.currency}
							available={available}
							drafts={drafts}
							onChange={setDrafts}
							leftLabel="còn dư"
						/>
					)}
				</div>
				{problem && !empty && (
					<p role="alert" className="text-sm text-destructive">
						{problem}
					</p>
				)}
				<DialogFooter>
					<DialogClose render={<Button variant="outline" />}>Huỷ</DialogClose>
					<Button
						disabled={!docs.data || !!problem || empty || settle.isPending}
						onClick={submit}
					>
						{settle.isPending && <Spinner />}
						Cấn trừ
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
