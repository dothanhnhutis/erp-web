import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { LoadError } from "#/components/common/load-error";
import { PageHeader } from "#/components/common/page-header";
import { Skeleton } from "#/components/ui/skeleton";
import { requirePermission } from "#/features/auth/guards";
import { VpCreateForm } from "#/features/vendor-payments/components/vp-create-form";
import { openInvoicesQueryOptions } from "#/features/vendor-payments/queries";
import { enumSearch, idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/vendor-payments/new")({
	validateSearch: z.object({
		vendor_id: idSearchSchema,
		currency: enumSearch(["VND", "USD"]),
		invoice_id: idSearchSchema,
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "VENDOR_PAYMENT_CREATE"),
	component: NewVendorPaymentPage,
});

function NewVendorPaymentPage() {
	const { vendor_id, currency = "VND", invoice_id } = Route.useSearch();
	const open = useQuery({
		...openInvoicesQueryOptions(vendor_id ?? "", currency),
		enabled: !!vendor_id,
	});
	const items = open.data?.items ?? [];

	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/vendor-payments", label: "Phiếu chi NCC" }}
				title="Tạo phiếu chi nhà cung cấp"
				description="Một phiếu chi trả được nhiều hoá đơn cùng nhà cung cấp và cùng loại tiền."
			/>
			{vendor_id && open.isPending ? (
				<Skeleton className="h-96 w-full rounded-2xl" />
			) : vendor_id && !open.data ? (
				<LoadError
					error={open.error}
					fallback="Không tải được hoá đơn còn nợ"
					onRetry={() => open.refetch()}
				/>
			) : (
				<VpCreateForm
					key={`${vendor_id}-${currency}-${invoice_id}`}
					initialVendor={items[0]?.vendor}
					initialCurrency={currency}
					initialInvoice={items.find((i) => i.id === invoice_id)}
				/>
			)}
		</div>
	);
}
