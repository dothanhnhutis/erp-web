import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { PageHeader } from "#/components/common/page-header";
import { Spinner } from "#/components/ui/spinner";
import { requirePermission } from "#/features/auth/guards";
import { productionOrderDetailQueryOptions } from "#/features/production-orders/queries";
import { IssueHeaderForm } from "#/features/stock-issues/components/issue-header-form";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/stock-issues/new")({
	// `?lot_id=`: mở từ chi tiết lô → sau khi tạo phiếu mở sẵn dialog thêm dòng cho lô đó.
	// `?production_order_id=`: mở từ lệnh sản xuất → chọn sẵn lệnh (loại xuất sản xuất)
	validateSearch: z.object({
		lot_id: idSearchSchema,
		issue_type: z
			.enum(["PRODUCTION", "QC_SAMPLE", "SALE", "RETURN_VENDOR", "SCRAP"])
			.optional()
			.catch(undefined),
		production_order_id: idSearchSchema,
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_ISSUE_CREATE"),
	component: NewStockIssuePage,
});

function NewStockIssuePage() {
	const { lot_id, issue_type, production_order_id } = Route.useSearch();
	const order = useQuery({
		...productionOrderDetailQueryOptions(production_order_id ?? ""),
		enabled: !!production_order_id,
	});
	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/stock-issues", label: "Xuất kho" }}
				title="Tạo phiếu xuất kho"
				description="Chọn loại xuất và tạo phiếu nháp, sau đó thêm các dòng xuất và ghi sổ."
			/>
			{production_order_id && order.isPending ? (
				<Spinner />
			) : (
				<IssueHeaderForm
					addLotId={lot_id}
					defaultType={production_order_id ? "PRODUCTION" : issue_type}
					defaultOrder={order.data}
				/>
			)}
		</div>
	);
}
