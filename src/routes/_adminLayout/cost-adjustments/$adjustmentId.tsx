import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { CostConsumption } from "#/api/vendor-invoice-api";
import { CodeName, PartySummary } from "#/components/common/code-name";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { InfoItem } from "#/components/common/info-item";
import { PageHeader } from "#/components/common/page-header";
import { Badge } from "#/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { DocLink } from "#/features/stock-docs/components/doc-link";
import { LotLink } from "#/features/stock-docs/components/line-cells";
import { issueTypeLabels } from "#/features/stock-docs/constants";
import { movementTypeMap } from "#/features/stock-reports/constants";
import { SignedMoney } from "#/features/vendor-invoices/components/signed-money";
import { costAdjDetailQueryOptions } from "#/features/vendor-invoices/queries";
import {
	formatDateTime,
	formatMoney,
	formatNumber,
	formatUnitCost,
} from "#/lib/format";

export const Route = createFileRoute(
	"/_adminLayout/cost-adjustments/$adjustmentId",
)({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			costAdjDetailQueryOptions(params.adjustmentId),
		),
	component: CostAdjustmentDetailPage,
});

const right = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};
const col = createDataTableColumns<CostConsumption>();
const columns = col.columns([
	col.display({
		id: "document",
		header: "Chứng từ",
		cell: ({ row: { original: c } }) => <DocLink doc={c.document} />,
	}),
	col.display({
		id: "type",
		header: "Loại",
		cell: ({ row: { original: c } }) => (
			<>
				{movementTypeMap[c.movement_type].label}
				{c.issue_type && (
					<div className="text-xs text-muted-foreground">
						{issueTypeLabels[c.issue_type]}
					</div>
				)}
				{c.production_order && (
					<div className="font-mono text-xs text-muted-foreground">
						{c.production_order.order_number} · mẻ {c.production_order.batch_no}
					</div>
				)}
			</>
		),
	}),
	col.accessor("qty_base", {
		header: "Lượng (ĐV chính)",
		meta: right,
		cell: ({ getValue }) => formatNumber(getValue()),
	}),
	col.accessor("value_vnd", {
		header: "Chênh lệch giá trị",
		meta: right,
		cell: ({ getValue }) => formatMoney(getValue(), "VND"),
	}),
]);

function CostAdjustmentDetailPage() {
	const { adjustmentId } = Route.useParams();
	const { data: adj } = useSuspenseQuery(
		costAdjDetailQueryOptions(adjustmentId),
	);
	const canViewInvoice = usePermission("VENDOR_INVOICE_VIEW");
	const base = adj.item.base_uom_code;

	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={adj.lot.lot_code}
				back={{ to: "/cost-adjustments", label: "Điều chỉnh giá vốn" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						Điều chỉnh giá vốn lô{" "}
						<span className="font-mono">{adj.lot.lot_code}</span>
						{adj.reverses_adjustment_id && (
							<Badge variant="outline">Đảo (huỷ hoá đơn)</Badge>
						)}
					</span>
				}
				description={
					<PartySummary name={adj.item.name} code={adj.item.code}>
						{formatDateTime(adj.adjusted_at)}
					</PartySummary>
				}
			/>

			<Card>
				<CardContent>
					<dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
						<InfoItem label="Lô">
							<LotLink lot={adj.lot} status={adj.lot.status} />
						</InfoItem>
						<InfoItem label="Hoá đơn NCC">
							{canViewInvoice ? (
								<Link
									to="/vendor-invoices/$invoiceId"
									params={{ invoiceId: adj.invoice.id }}
									className="font-mono hover:underline"
								>
									{adj.invoice.invoice_number}
								</Link>
							) : (
								<span className="font-mono">{adj.invoice.invoice_number}</span>
							)}
							<CodeName
								name={adj.invoice.vendor.name}
								code={adj.invoice.vendor.code}
								note={`HĐ ${
									adj.invoice.series
										? `${adj.invoice.series} · ${adj.invoice.number}`
										: adj.invoice.number
								}`}
							/>
						</InfoItem>
						<InfoItem label="Người thực hiện">
							{adj.created_by.username ?? adj.created_by.email}
						</InfoItem>
						<InfoItem label="Tổng chênh lệch">
							<span className="text-base font-semibold">
								<SignedMoney value={adj.amount_vnd} />
							</span>
						</InfoItem>
						<InfoItem label={`Giá vốn / ${base}`}>
							{formatUnitCost(adj.old_unit_cost_vnd)} →{" "}
							<span className="font-medium">
								{formatUnitCost(adj.new_unit_cost_vnd)}
							</span>{" "}
							<span className="text-xs text-muted-foreground">
								({Number(adj.unit_cost_delta_vnd) > 0 ? "+" : ""}
								{formatUnitCost(adj.unit_cost_delta_vnd)})
							</span>
						</InfoItem>
						<InfoItem label="Lượng nhận của lô">
							{formatNumber(adj.lot_qty_base)} {base}
						</InfoItem>
						<InfoItem label="Phần còn tồn (ghi vào sổ kho)">
							{formatNumber(adj.remaining_qty_base)} {base} ·{" "}
							<SignedMoney value={adj.remaining_value_vnd} />
						</InfoItem>
						<InfoItem label="Phần đã xuất (kế toán xử lý)">
							{formatNumber(adj.consumed_qty_base)} {base} ·{" "}
							<SignedMoney value={adj.consumed_value_vnd} />
						</InfoItem>
					</dl>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Hàng đã ra khỏi lô trước lần điều chỉnh</CardTitle>
					<CardDescription>
						Phần chênh lệch của lượng này không vào tồn kho; kế toán phân bổ vào
						giá vốn hàng bán / chi phí sản xuất theo từng chứng từ.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<DataTable
						columns={columns}
						data={adj.consumption}
						getRowId={(c) =>
							`${c.document.kind}-${c.document.id}-${c.movement_type}`
						}
						emptyMessage="Lô chưa xuất gì trước lần điều chỉnh này."
					/>
				</CardContent>
			</Card>
		</div>
	);
}
