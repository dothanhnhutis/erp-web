import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { LoadError } from "#/components/common/load-error";
import { PageHeader } from "#/components/common/page-header";
import { Skeleton } from "#/components/ui/skeleton";
import { requirePermission } from "#/features/auth/guards";
import { CrCreateForm } from "#/features/customer-receipts/components/cr-create-form";
import { customerQueryOptions } from "#/features/customers/queries";
import { openReceivablesQueryOptions } from "#/features/receivables/queries";
import { enumSearch, idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/customer-receipts/new")({
	validateSearch: z.object({
		customer_id: idSearchSchema,
		currency: enumSearch(["VND", "USD"]),
		invoice_id: idSearchSchema,
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_RECEIPT_CREATE"),
	component: NewCustomerReceiptPage,
});

function NewCustomerReceiptPage() {
	const { customer_id, currency = "VND", invoice_id } = Route.useSearch();
	const open = useQuery({
		...openReceivablesQueryOptions(customer_id ?? "", currency),
		enabled: !!customer_id,
	});
	const customer = useQuery({
		...customerQueryOptions(customer_id ?? ""),
		enabled: !!customer_id && open.data?.items.length === 0,
	});
	const items = open.data?.items ?? [];
	const initialCustomer = items[0]?.customer ?? customer.data;

	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/customer-receipts", label: "Phiếu thu" }}
				title="Tạo phiếu thu"
				description="Một phiếu thu trừ được nhiều chứng từ nợ cùng khách hàng và cùng loại tiền."
			/>
			{customer_id &&
			(open.isPending ||
				(!!open.data && items.length === 0 && customer.isPending)) ? (
				<Skeleton className="h-96 w-full rounded-2xl" />
			) : customer_id && !open.data ? (
				<LoadError
					error={open.error}
					fallback="Không tải được chứng từ còn nợ"
					onRetry={() => open.refetch()}
				/>
			) : (
				<CrCreateForm
					key={`${customer_id}-${currency}-${invoice_id}-${initialCustomer?.id}`}
					initialCustomer={initialCustomer}
					initialCurrency={currency}
					initialInvoice={items.find((i) => i.id === invoice_id)}
				/>
			)}
		</div>
	);
}
