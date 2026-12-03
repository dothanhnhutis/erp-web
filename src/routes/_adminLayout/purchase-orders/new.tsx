import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { requirePermission } from "#/features/auth/guards";
import { PoHeaderForm } from "#/features/purchase-orders/components/po-header-form";

export const Route = createFileRoute("/_adminLayout/purchase-orders/new")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PURCHASE_ORDER_CREATE"),
	component: NewPurchaseOrderPage,
});

function NewPurchaseOrderPage() {
	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/purchase-orders", label: "Phiếu mua hàng" }}
				title="Tạo phiếu mua hàng"
				description="Tạo phiếu nháp trước, sau đó thêm các dòng hàng và xác nhận phiếu."
			/>
			<PoHeaderForm />
		</div>
	);
}
