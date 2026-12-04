import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { PageHeader } from "#/components/common/page-header";
import { Skeleton } from "#/components/ui/skeleton";
import { requirePermission } from "#/features/auth/guards";
import { ViCreateForm } from "#/features/vendor-invoices/components/vi-create-form";
import { uninvoicedQueryOptions } from "#/features/vendor-invoices/queries";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/vendor-invoices/new")({
	// `?vendor_id=&gr_ids=`: mở từ phiếu nhập / trang hàng chưa có hoá đơn → chọn sẵn NCC + phiếu
	validateSearch: z.object({
		vendor_id: idSearchSchema,
		gr_ids: z.array(z.uuid()).max(50).optional().catch(undefined),
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "VENDOR_INVOICE_CREATE"),
	component: NewVendorInvoicePage,
});

function NewVendorInvoicePage() {
	const { vendor_id, gr_ids } = Route.useSearch();
	// Lấy NCC từ dòng chưa lập hoá đơn (không cần quyền xem danh mục NCC)
	const vendor = useQuery({
		...uninvoicedQueryOptions({ vendor_id, page_size: 1 }),
		enabled: !!vendor_id,
		select: (page) => page.items[0]?.vendor,
	});

	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/vendor-invoices", label: "Hoá đơn NCC" }}
				title="Tạo hoá đơn nhà cung cấp"
				description="Nhập thông tin hoá đơn giấy / điện tử; dòng hàng lấy từ các phiếu nhập theo PO đã ghi sổ."
			/>
			{vendor_id && vendor.isPending ? (
				<Skeleton className="h-96 w-full rounded-2xl" />
			) : (
				// key: dựng lại form khi NCC tải xong
				<ViCreateForm
					key={vendor.data?.id ?? "blank"}
					initialVendor={vendor.data}
					initialGrIds={vendor.data ? (gr_ids ?? []) : []}
				/>
			)}
		</div>
	);
}
