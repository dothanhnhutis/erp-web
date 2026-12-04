import { useQueries } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import * as z from "zod";
import { PageHeader } from "#/components/common/page-header";
import { Skeleton } from "#/components/ui/skeleton";
import { requirePermission } from "#/features/auth/guards";
import { lotDetailQueryOptions } from "#/features/lots/queries";
import { MAX_PREFILL_LOTS } from "#/features/stock-docs/constants";
import {
	TransferHeaderForm,
	toPrefillRows,
} from "#/features/stock-transfers/components/transfer-header-form";
import { getErrorMessage } from "#/lib/form-errors";

// `?lot_ids=a,b`: mở từ danh sách lô (chờ cất hàng) / chi tiết lô → điền sẵn các chỗ tồn của lô
const lotIdsSchema = z
	.string()
	.optional()
	.catch(undefined)
	.transform((v) =>
		(v ?? "")
			.split(",")
			.filter((id) => z.uuid().safeParse(id).success)
			.slice(0, MAX_PREFILL_LOTS),
	);

export const Route = createFileRoute("/_adminLayout/stock-transfers/new")({
	validateSearch: z.object({ lot_ids: lotIdsSchema }),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_TRANSFER_CREATE"),
	component: NewStockTransferPage,
});

function NewStockTransferPage() {
	const { lot_ids } = Route.useSearch();
	const lots = useQueries({
		queries: lot_ids.map((id) => lotDetailQueryOptions(id)),
		combine: (results) => ({
			pending: results.some((r) => r.isPending),
			error: results.find((r) => r.isError)?.error,
			data: results.flatMap((r) => (r.data ? [r.data] : [])),
		}),
	});
	const prefill = useMemo(() => toPrefillRows(lots.data), [lots.data]);

	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/stock-transfers", label: "Chuyển kho" }}
				title="Tạo phiếu chuyển kho"
				description="Tạo phiếu nháp; mở từ danh sách lô sẽ điền sẵn hàng cần chuyển."
			/>
			{lots.error && (
				<p className="text-sm text-destructive">
					{getErrorMessage(lots.error, "Không tải được một số lô đã chọn")}
				</p>
			)}
			{lot_ids.length > 0 && lots.pending ? (
				<Skeleton className="h-96 w-full rounded-2xl" />
			) : (
				<TransferHeaderForm prefill={prefill} />
			)}
		</div>
	);
}
