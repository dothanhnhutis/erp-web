import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { requirePermission } from "#/features/auth/guards";
import { SoHeaderForm } from "#/features/sales-orders/components/so-header-form";

export const Route = createFileRoute("/_adminLayout/sales-orders/new")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "SALES_ORDER_CREATE"),
	component: NewSalesOrderPage,
});

function NewSalesOrderPage() {
	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/sales-orders", label: "Đơn bán hàng" }}
				title="Tạo đơn bán hàng"
				description="Tạo đơn nháp trước, sau đó thêm các dòng hàng và xác nhận đơn."
			/>
			<SoHeaderForm />
		</div>
	);
}
