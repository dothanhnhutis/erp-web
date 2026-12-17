import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { LoadError } from "#/components/common/load-error";
import { PageHeader } from "#/components/common/page-header";
import { WarningBox } from "#/components/common/warning-box";
import { Spinner } from "#/components/ui/spinner";
import { requirePermission } from "#/features/auth/guards";
import { productionOrderDetailQueryOptions } from "#/features/production-orders/queries";
import { isOpenSo, soStatusMap } from "#/features/sales-orders/constants";
import { soDetailQueryOptions } from "#/features/sales-orders/queries";
import { IssueHeaderForm } from "#/features/stock-issues/components/issue-header-form";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/stock-issues/new")({
	validateSearch: z.object({
		lot_id: idSearchSchema,
		issue_type: z
			.enum(["PRODUCTION", "QC_SAMPLE", "SALE", "RETURN_VENDOR", "SCRAP"])
			.optional()
			.catch(undefined),
		production_order_id: idSearchSchema,
		sales_order_id: idSearchSchema,
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_ISSUE_CREATE"),
	component: NewStockIssuePage,
});

function NewStockIssuePage() {
	const { lot_id, issue_type, production_order_id, sales_order_id } =
		Route.useSearch();
	const order = useQuery({
		...productionOrderDetailQueryOptions(production_order_id ?? ""),
		enabled: !!production_order_id,
	});
	const salesOrder = useQuery({
		...soDetailQueryOptions(sales_order_id ?? ""),
		enabled: !!sales_order_id,
	});
	const openSalesOrder =
		salesOrder.data && isOpenSo(salesOrder.data.status)
			? salesOrder.data
			: undefined;

	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/stock-issues", label: "Xuất kho" }}
				title="Tạo phiếu xuất kho"
				description="Chọn loại xuất và tạo phiếu nháp, sau đó thêm các dòng xuất và ghi sổ."
			/>
			{salesOrder.data && !openSalesOrder && (
				<WarningBox>
					Đơn bán {salesOrder.data.so_number} đang ở trạng thái "
					{soStatusMap[salesOrder.data.status].label}", không xuất hàng theo đơn
					này được.
				</WarningBox>
			)}
			{(production_order_id && order.isPending) ||
			(sales_order_id && salesOrder.isPending) ? (
				<Spinner />
			) : sales_order_id && !salesOrder.data ? (
				<LoadError
					error={salesOrder.error}
					fallback="Không tải được đơn bán"
					onRetry={() => salesOrder.refetch()}
				/>
			) : (
				<IssueHeaderForm
					addLotId={lot_id}
					defaultType={
						production_order_id
							? "PRODUCTION"
							: sales_order_id
								? "SALE"
								: issue_type
					}
					defaultOrder={order.data}
					defaultSalesOrder={openSalesOrder}
				/>
			)}
		</div>
	);
}
