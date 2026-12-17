import { useForm } from "@tanstack/react-form";
import type { SalesOrderDetail } from "#/api/sales-order-api";
import type { StockIssueDetail } from "#/api/stock-issue-api";
import { FormDialog } from "#/components/common/form-dialog";
import { toast } from "#/components/ui/toast";
import {
	type DeliveryDrafts,
	deliveryRequests,
	deliveryRows,
} from "#/features/sales-orders/delivery";
import { getErrorMessage } from "#/lib/form-errors";
import { useIssueMutations } from "../hooks";
import { pickSaleLines } from "../sale-picks";
import { DeliveryRows } from "./delivery-rows";

export function IssueOrderLinesDialog({
	open,
	onOpenChange,
	issue,
	order,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	issue: StockIssueDetail;
	order: SalesOrderDetail;
}) {
	const { addLines } = useIssueMutations(issue.id);
	const form = useForm({
		defaultValues: { drafts: {} as DeliveryDrafts },
		onSubmit: async ({ value }) => {
			const rows = deliveryRows(order.lines, value.drafts, issue.lines);
			if (rows.some((r) => r.problem)) {
				toast.add({ type: "error", title: "Kiểm tra lại số lượng xuất" });
				return;
			}
			const requests = deliveryRequests(rows);
			if (requests.length === 0) {
				toast.add({ type: "error", title: "Chọn ít nhất một dòng của đơn" });
				return;
			}
			try {
				const { lines, problems } = await pickSaleLines(
					requests,
					issue.issued_at,
				);
				if (lines.length === 0) {
					toast.add({
						type: "error",
						title: "Không có tồn để xuất",
						description: problems.join("; ") || undefined,
					});
					return;
				}
				const { data } = await addLines.mutateAsync(lines);
				toast.add({
					type: problems.length > 0 ? "warning" : "success",
					title: `Đã thêm ${data.lines.length - issue.lines.length} dòng`,
					description:
						problems.length > 0 ? `Chưa đủ: ${problems.join("; ")}` : undefined,
				});
				onOpenChange(false);
			} catch (error) {
				toast.add({ type: "error", title: getErrorMessage(error) });
			}
		},
	});

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title="Thêm từ đơn bán"
			description={`Đơn ${order.so_number}. Số còn phải giao đã trừ các dòng đang có trong phiếu này; lô / vị trí chọn theo FEFO.`}
			submitLabel="Thêm dòng"
			className="sm:max-w-2xl"
		>
			<form.Field name="drafts">
				{(field) => {
					const rows = deliveryRows(
						order.lines,
						field.state.value,
						issue.lines,
					);
					return rows.length > 0 ? (
						<DeliveryRows
							rows={rows}
							onChange={(lineId, patch) =>
								field.handleChange((prev) => ({
									...prev,
									[lineId]: { ...prev[lineId], ...patch },
								}))
							}
						/>
					) : (
						<p className="text-sm text-muted-foreground">
							Phiếu đã có đủ hàng cho phần còn phải giao của đơn.
						</p>
					);
				}}
			</form.Field>
		</FormDialog>
	);
}
