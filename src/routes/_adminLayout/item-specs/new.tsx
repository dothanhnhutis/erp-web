import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { requirePermission } from "#/features/auth/guards";
import { SpecEditor } from "#/features/quality/components/spec-editor";

export const Route = createFileRoute("/_adminLayout/item-specs/new")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "LOT_QC"),
	component: NewSpecPage,
});

function NewSpecPage() {
	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/item-specs", label: "Tiêu chuẩn chất lượng" }}
				title="Lập tiêu chuẩn"
				description="Chọn hàng, nhập các chỉ tiêu phải đạt rồi tạo bản nháp. Phiên bản do hệ thống cấp."
			/>
			<SpecEditor />
		</div>
	);
}
