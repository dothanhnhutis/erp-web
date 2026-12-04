import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { PageHeader } from "#/components/common/page-header";
import { requirePermission } from "#/features/auth/guards";
import { AdjustmentHeaderForm } from "#/features/stock-adjustments/components/adjustment-header-form";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/stock-adjustments/new")({
	// `?lot_id=`: mở từ chi tiết lô → sau khi tạo phiếu mở sẵn dialog thêm dòng cho lô đó.
	// `?reason=`: lý do chọn sẵn (vd EXPIRED từ màn cảnh báo hết hạn)
	validateSearch: z.object({
		lot_id: idSearchSchema,
		reason: z
			.enum(["DAMAGE", "LOSS", "FOUND", "EXPIRED", "OTHER"])
			.optional()
			.catch(undefined),
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_ADJUSTMENT_CREATE"),
	component: NewStockAdjustmentPage,
});

function NewStockAdjustmentPage() {
	const { lot_id, reason } = Route.useSearch();
	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/stock-adjustments", label: "Điều chỉnh tồn" }}
				title="Tạo phiếu điều chỉnh tồn"
				description="Chọn lý do và tạo phiếu nháp, sau đó thêm các dòng điều chỉnh và ghi sổ."
			/>
			<AdjustmentHeaderForm addLotId={lot_id} defaultReason={reason} />
		</div>
	);
}
