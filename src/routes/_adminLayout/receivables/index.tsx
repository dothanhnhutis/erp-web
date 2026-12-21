import { createFileRoute } from "@tanstack/react-router";
import globalServices from "#/api/global";
import { DatePicker } from "#/components/common/date-pickers";
import { ExportButton } from "#/components/common/export-button";
import { PageHeader } from "#/components/common/page-header";
import { SCROLL_TABS_LIST } from "#/components/common/scroll-tabs";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { ReceivableInvoicesTab } from "#/features/receivables/components/receivable-invoices-tab";
import { ReceivableSummaryTab } from "#/features/receivables/components/receivable-summary-tab";
import {
	invoicesQuery,
	type ReceivableSearch,
	receivableSearchSchema,
	summaryQuery,
} from "#/features/receivables/search";
import { formatDate, todayVN } from "#/lib/format";
import { listSearchSetters } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/receivables/")({
	validateSearch: receivableSearchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_RECEIPT_VIEW"),
	component: ReceivablesPage,
});

function ReceivablesPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const view = search.view ?? "summary";
	const setters = listSearchSetters<ReceivableSearch>(navigate);
	const today = todayVN();

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Công nợ khách hàng"
				description={`Tính theo ngày chứng từ và ngày thu đến hết ${formatDate(search.as_of ?? today)}. Mỗi loại tiền tính riêng.`}
				actions={
					<>
						<ExportButton
							fetchFile={() =>
								view === "invoices"
									? globalServices.receivable.exportInvoices(
											invoicesQuery(search),
										)
									: globalServices.receivable.exportSummary(
											summaryQuery(search),
										)
							}
						/>
						<DatePicker
							value={search.as_of ?? today}
							max={today}
							className="w-44"
							onChange={(date) =>
								setters.setFilter({ as_of: date === today ? undefined : date })
							}
						/>
					</>
				}
			/>
			<Tabs
				value={view}
				onValueChange={(next) =>
					navigate({
						search: {
							view: next === "invoices" ? "invoices" : undefined,
							as_of: search.as_of,
						},
						replace: true,
					})
				}
			>
				<TabsList className={SCROLL_TABS_LIST}>
					<TabsTrigger value="summary">Theo khách hàng</TabsTrigger>
					<TabsTrigger value="invoices">Chứng từ còn nợ</TabsTrigger>
				</TabsList>
			</Tabs>
			{view === "invoices" ? (
				<ReceivableInvoicesTab search={search} {...setters} />
			) : (
				<ReceivableSummaryTab search={search} {...setters} />
			)}
		</div>
	);
}
