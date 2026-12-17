import { createFileRoute } from "@tanstack/react-router";
import globalServices from "#/api/global";
import { DatePicker } from "#/components/common/date-pickers";
import { ExportButton } from "#/components/common/export-button";
import { PageHeader } from "#/components/common/page-header";
import { SCROLL_TABS_LIST } from "#/components/common/scroll-tabs";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { PayableInvoicesTab } from "#/features/payables/components/payable-invoices-tab";
import { PayableSummaryTab } from "#/features/payables/components/payable-summary-tab";
import {
	invoicesQuery,
	type PayableSearch,
	payableSearchSchema,
	summaryQuery,
} from "#/features/payables/search";
import { formatDate, todayVN } from "#/lib/format";
import { listSearchSetters } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/payables/")({
	validateSearch: payableSearchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "VENDOR_PAYMENT_VIEW"),
	component: PayablesPage,
});

function PayablesPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const view = search.view ?? "summary";
	const setters = listSearchSetters<PayableSearch>(navigate);
	const today = todayVN();

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Công nợ nhà cung cấp"
				description={`Tính theo ngày hoá đơn và ngày chi đến hết ${formatDate(search.as_of ?? today)}. Mỗi loại tiền tính riêng.`}
				actions={
					<>
						<ExportButton
							fetchFile={() =>
								view === "invoices"
									? globalServices.payable.exportInvoices(invoicesQuery(search))
									: globalServices.payable.exportSummary(summaryQuery(search))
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
					<TabsTrigger value="summary">Theo nhà cung cấp</TabsTrigger>
					<TabsTrigger value="invoices">Hoá đơn còn nợ</TabsTrigger>
				</TabsList>
			</Tabs>
			{view === "invoices" ? (
				<PayableInvoicesTab search={search} {...setters} />
			) : (
				<PayableSummaryTab search={search} {...setters} />
			)}
		</div>
	);
}
