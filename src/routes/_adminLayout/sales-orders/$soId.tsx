import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PartySummary } from "#/components/common/code-name";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { requirePermission } from "#/features/auth/guards";
import { SoActions } from "#/features/sales-orders/components/so-actions";
import { SoHeaderForm } from "#/features/sales-orders/components/so-header-form";
import { SoLinesCard } from "#/features/sales-orders/components/so-lines-card";
import { SoShortage } from "#/features/sales-orders/components/so-shortage";
import {
	SoHistoryCard,
	SoIssuesCard,
} from "#/features/sales-orders/components/so-side-cards";
import { isOpenSo, soStatusMap } from "#/features/sales-orders/constants";
import {
	soAvailabilityQueryOptions,
	soDetailQueryOptions,
} from "#/features/sales-orders/queries";
import { formatDate, formatMoney } from "#/lib/format";

export const Route = createFileRoute("/_adminLayout/sales-orders/$soId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "SALES_ORDER_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(soDetailQueryOptions(params.soId)),
	component: SalesOrderDetailPage,
});

function SalesOrderDetailPage() {
	const { soId } = Route.useParams();
	const { data: so } = useSuspenseQuery(soDetailQueryOptions(soId));
	const [dirty, setDirty] = useState(false);
	const checkStock =
		so.lines.length > 0 && (so.status === "DRAFT" || isOpenSo(so.status));
	const availability = useQuery({
		...soAvailabilityQueryOptions(so.id),
		enabled: checkStock,
	});

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={so.so_number}
				back={{ to: "/sales-orders", label: "Đơn bán hàng" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{so.so_number}</span>
						<StatusBadge status={so.status} map={soStatusMap} />
					</span>
				}
				description={
					<PartySummary name={so.customer.name} code={so.customer.code}>
						Ngày đặt {formatDate(so.order_date)} ·{" "}
						<span className="font-medium text-foreground">
							{formatMoney(so.total_amount, so.currency)}
						</span>
					</PartySummary>
				}
				actions={<SoActions so={so} dirty={dirty} />}
			/>

			{checkStock && <SoShortage so={so} availability={availability} />}

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<SoLinesCard so={so} availability={availability.data} />
					<SoHeaderForm key={so.id} so={so} onDirtyChange={setDirty} />
				</div>
				<div className="space-y-6">
					<SoIssuesCard so={so} />
					<SoHistoryCard so={so} />
				</div>
			</div>
		</div>
	);
}
