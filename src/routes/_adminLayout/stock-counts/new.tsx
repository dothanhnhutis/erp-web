import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { requirePermission } from "#/features/auth/guards";
import { CountHeaderForm } from "#/features/stock-counts/components/count-header-form";

export const Route = createFileRoute("/_adminLayout/stock-counts/new")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_COUNT_CREATE"),
	component: NewStockCountPage,
});

function NewStockCountPage() {
	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/stock-counts", label: "Kiểm kê" }}
				title="Tạo phiếu kiểm kê"
				description="Chọn phạm vi và tạo phiếu nháp; bắt đầu đếm khi đã sẵn sàng tại kho."
			/>
			<CountHeaderForm />
		</div>
	);
}
