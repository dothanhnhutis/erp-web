import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { PageHeader } from "#/components/common/page-header";
import { Spinner } from "#/components/ui/spinner";
import { requirePermission } from "#/features/auth/guards";
import { bomDetailQueryOptions } from "#/features/boms/queries";
import { OrderHeaderForm } from "#/features/production-orders/components/order-header-form";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/production-orders/new")({
	// `?bom_id=`: tạo từ trang công thức → chọn sẵn hàng ra + công thức
	validateSearch: z.object({ bom_id: idSearchSchema }),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PRODUCTION_ORDER_CREATE"),
	component: NewProductionOrderPage,
});

function NewProductionOrderPage() {
	const { bom_id } = Route.useSearch();
	const bom = useQuery({
		...bomDetailQueryOptions(bom_id ?? ""),
		enabled: !!bom_id,
	});
	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/production-orders", label: "Lệnh sản xuất" }}
				title="Tạo lệnh sản xuất"
				description="Chọn hàng ra và lượng sản xuất, tạo lệnh nháp rồi phát lệnh để giữ nguyên vật liệu."
			/>
			{bom_id && bom.isPending ? (
				<Spinner />
			) : (
				<OrderHeaderForm
					initialBom={bom.data?.status === "ACTIVE" ? bom.data : undefined}
				/>
			)}
		</div>
	);
}
