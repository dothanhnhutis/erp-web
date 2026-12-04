import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { requirePermission } from "#/features/auth/guards";
import { BomEditor } from "#/features/boms/components/bom-editor";

export const Route = createFileRoute("/_adminLayout/boms/new")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "BOM_CREATE"),
	component: NewBomPage,
});

function NewBomPage() {
	return (
		<div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/boms", label: "Công thức" }}
				title="Tạo công thức"
				description="Chọn loại sản xuất và hàng ra, soạn các pha / dòng thành phần rồi tạo bản nháp. Phiên bản do hệ thống cấp."
			/>
			<BomEditor />
		</div>
	);
}
