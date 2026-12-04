import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { PageHeader } from "#/components/common/page-header";
import { Skeleton } from "#/components/ui/skeleton";
import { requirePermission } from "#/features/auth/guards";
import { GrCreateForm } from "#/features/goods-receipts/components/gr-create-form";
import { poDetailQueryOptions } from "#/features/purchase-orders/queries";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/goods-receipts/new")({
	// `?po_id=`: mở từ trang phiếu mua hàng → chọn sẵn NCC + PO
	validateSearch: z.object({ po_id: idSearchSchema }),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "GOODS_RECEIPT_CREATE"),
	component: NewGoodsReceiptPage,
});

function NewGoodsReceiptPage() {
	const { po_id } = Route.useSearch();
	const po = useQuery({
		...poDetailQueryOptions(po_id ?? ""),
		enabled: !!po_id,
	});

	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/goods-receipts", label: "Nhập kho" }}
				title="Tạo phiếu nhập kho"
				description="Tạo phiếu nháp; phiếu theo PO có thể điền sẵn các dòng còn chưa nhận."
			/>
			{po_id && po.isPending ? (
				<Skeleton className="h-96 w-full rounded-2xl" />
			) : (
				// key: dựng lại form khi PO tải xong
				<GrCreateForm key={po.data?.id ?? "blank"} initialPo={po.data} />
			)}
		</div>
	);
}
