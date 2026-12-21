import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { requirePermission } from "#/features/auth/guards";
import { PlanEditor } from "#/features/production-plans/components/plan-editor";

export const Route = createFileRoute("/_adminLayout/production-plans/new")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PRODUCTION_ORDER_CREATE"),
	component: NewProductionPlanPage,
});

function NewProductionPlanPage() {
	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/production-plans", label: "Kế hoạch sản xuất" }}
				title="Lập kế hoạch sản xuất"
				description="Chọn công thức và số lượng cần sản xuất; hệ thống trừ tồn kho rồi lập danh sách hàng cần mua."
			/>
			<PlanEditor />
		</div>
	);
}
