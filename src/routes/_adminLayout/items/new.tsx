import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { requirePermission } from "#/features/auth/guards";
import { ItemForm } from "#/features/items/components/item-form";

export const Route = createFileRoute("/_adminLayout/items/new")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "ITEM_CREATE"),
	component: NewItemPage,
});

function NewItemPage() {
	return (
		<div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/items", label: "Hàng hoá" }}
				title="Thêm hàng hoá"
				description="Sau khi tạo có thể khai báo quy đổi đơn vị, ảnh và tài liệu."
			/>
			<ItemForm />
		</div>
	);
}
