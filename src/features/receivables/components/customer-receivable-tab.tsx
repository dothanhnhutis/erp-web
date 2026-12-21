import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { FileTextIcon, HandCoinsIcon, ReceiptTextIcon } from "lucide-react";
import { useState } from "react";
import { LoadError } from "#/components/common/load-error";
import { buttonVariants } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { usePermission } from "#/features/auth/permissions";
import { receivableSummaryQueryOptions } from "../queries";
import type { ReceivableSearch } from "../search";
import { ReceivableInvoicesTab } from "./receivable-invoices-tab";
import { ReceivableTotalCard } from "./receivable-summary-tab";

export function CustomerReceivableTab({ customerId }: { customerId: string }) {
	const canCreate = usePermission("CUSTOMER_RECEIPT_CREATE");
	const canViewInvoices = usePermission("CUSTOMER_INVOICE_VIEW");
	const summary = useQuery(
		receivableSummaryQueryOptions({ customer_id: customerId }),
	);
	const [search, setSearchState] = useState<ReceivableSearch>({
		customer_id: customerId,
	});
	const setSearch = (patch: Partial<ReceivableSearch>) =>
		setSearchState((prev) => ({ ...prev, ...patch }));
	const setFilter = (patch: Partial<ReceivableSearch>) =>
		setSearch({ ...patch, page: undefined });
	const items = summary.data?.items ?? [];

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-center gap-2">
				<Link
					to="/customers/$customerId/statement"
					params={{ customerId }}
					className={buttonVariants({ variant: "outline" })}
				>
					<FileTextIcon />
					Biên bản đối chiếu
				</Link>
				{canCreate && (
					<Link
						to="/customer-receipts/new"
						search={{ customer_id: customerId }}
						className={buttonVariants({ variant: "outline" })}
					>
						<HandCoinsIcon />
						Lập phiếu thu
					</Link>
				)}
				{canViewInvoices && (
					<Link
						to="/customer-invoices"
						search={{ customer_id: customerId }}
						className={buttonVariants({ variant: "outline" })}
					>
						<ReceiptTextIcon />
						Hoá đơn bán
					</Link>
				)}
			</div>

			{summary.isPending ? (
				<Skeleton className="h-32 w-full rounded-2xl" />
			) : !summary.data ? (
				<LoadError
					error={summary.error}
					fallback="Không tải được công nợ"
					onRetry={() => summary.refetch()}
				/>
			) : items.length === 0 ? (
				<p className="rounded-2xl border px-4 py-3 text-sm text-muted-foreground">
					Khách hàng không còn công nợ và không có tiền trả trước.
				</p>
			) : (
				<div className="grid gap-4 lg:grid-cols-2">
					{items.map((item) => (
						<ReceivableTotalCard key={item.currency} total={item} />
					))}
				</div>
			)}

			<div className="space-y-3">
				<h2 className="text-lg font-semibold">Chứng từ còn nợ</h2>
				<ReceivableInvoicesTab
					fixedCustomer
					search={search}
					setSearch={setSearch}
					setFilter={setFilter}
				/>
			</div>
		</div>
	);
}
