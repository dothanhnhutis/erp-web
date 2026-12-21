import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { isStaleError } from "#/api/api";
import type { CustomerReceiptDetail } from "#/api/customer-receipt-api";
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
import { openReceivablesQueryOptions } from "#/features/receivables/queries";
import { formatMoney } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import {
	allocationError,
	allocationInputs,
	allocationRows,
	draftsFrom,
	mergeOpenDocs,
	sameDrafts,
} from "../allocations";
import { useReceiptMutations } from "../hooks";
import { AllocationPicker } from "./allocation-picker";

export function AllocationDialog({
	receipt,
	open,
	onOpenChange,
}: {
	receipt: CustomerReceiptDetail;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const [base] = useState(receipt);
	const adding = base.status === "POSTED";
	const saved = adding ? {} : draftsFrom(base.allocations);
	const [drafts, setDrafts] = useState(saved);
	const { replaceAllocations, addAllocations } = useReceiptMutations(
		receipt.id,
	);
	const save = adding ? addAllocations : replaceAllocations;
	const invoices = useQuery({
		...openReceivablesQueryOptions(base.customer.id, base.currency),
		refetchOnMount: "always",
	});

	const available = adding ? base.unallocated_amount : base.amount;
	const rows = mergeOpenDocs(
		invoices.data?.items ?? [],
		adding ? [] : base.allocations,
	);
	const problem = allocationError(
		allocationRows(rows, drafts),
		drafts,
		available,
	);
	const unchanged = sameDrafts(drafts, saved);

	const submit = async () => {
		try {
			await runAction(
				() =>
					save.mutateAsync({
						revision: base.revision,
						input: allocationInputs(drafts),
					}),
				adding ? "Đã phân bổ thêm vào chứng từ" : "Đã lưu phân bổ",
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
				if (!save.isPending) onOpenChange(next);
			}}
		>
			<DialogContent className="sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>
						{adding
							? "Phân bổ thêm khoản khách trả trước"
							: "Phân bổ vào chứng từ nợ"}
					</DialogTitle>
					<DialogDescription>
						{adding ? "Còn phân bổ được" : "Số tiền phiếu thu"}{" "}
						{formatMoney(available, base.currency)}.
						{adding &&
							" Phân bổ của phiếu đã thu chỉ cộng thêm, không sửa lại."}
					</DialogDescription>
				</DialogHeader>
				<div className="-mx-1 max-h-[65vh] overflow-y-auto px-1 py-1">
					{invoices.isPending ? (
						<Skeleton className="h-32 w-full rounded-2xl" />
					) : !invoices.data ? (
						<LoadError
							error={invoices.error}
							fallback="Không tải được chứng từ còn nợ"
							onRetry={() => invoices.refetch()}
						/>
					) : (
						<AllocationPicker
							invoices={rows}
							truncated={
								invoices.data.pagination.total > invoices.data.items.length
							}
							currency={base.currency}
							available={available}
							drafts={drafts}
							onChange={setDrafts}
						/>
					)}
				</div>
				{problem && !unchanged && (
					<p role="alert" className="text-sm text-destructive">
						{problem}
					</p>
				)}
				<DialogFooter>
					<DialogClose render={<Button variant="outline" />}>Huỷ</DialogClose>
					<Button
						disabled={
							!invoices.data || !!problem || unchanged || save.isPending
						}
						onClick={submit}
					>
						{save.isPending && <Spinner />}
						{adding ? "Phân bổ" : "Lưu phân bổ"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
