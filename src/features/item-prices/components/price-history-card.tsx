import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import type { PriceHistoryQuery, PurchasePoint } from "#/api/item-price-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DateRangeFilter } from "#/components/common/date-range-filter";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { usePermission } from "#/features/auth/permissions";
import { VendorFilter } from "#/features/vendors/components/vendor-filter";
import { formatNumber } from "#/lib/format";
import { priceHistoryQueryOptions } from "../queries";
import { useWithVat } from "../vat";
import { PointPrice, PointSource, UnitPrice } from "./price-cells";
import { VatSwitch } from "./vat-switch";

const right = {
	className: "text-right",
	headerClassName: "text-right",
};

export function PriceHistoryCard({ itemId }: { itemId: string }) {
	const [query, setQuery] = useState<PriceHistoryQuery>({});
	const [withVat] = useWithVat();
	const canViewVendors = usePermission("VENDOR_VIEW");
	const history = useQuery(priceHistoryQueryOptions(itemId, query));
	const unit = history.data?.unit;

	const col = createDataTableColumns<PurchasePoint>();
	const columns = col.columns([
		col.display({
			id: "source",
			header: "Lần nhập",
			cell: ({ row: { original: p } }) => <PointSource point={p} />,
		}),
		col.display({
			id: "qty",
			header: "Số lượng",
			meta: right,
			cell: ({ row: { original: p } }) => (
				<span className="whitespace-nowrap">
					{formatNumber(p.qty)} {unit?.code}
				</span>
			),
		}),
		col.display({
			id: "price",
			header: "Giá nhập",
			meta: right,
			cell: ({ row: { original: p } }) =>
				unit && <PointPrice point={p} unit={unit} withVat={withVat} />,
		}),
		col.display({
			id: "lot",
			header: "Giá vốn lô (sau hoá đơn)",
			meta: right,
			cell: ({ row: { original: p } }) =>
				p.lot && unit ? (
					<div className="space-y-0.5">
						<div className="font-medium">
							<UnitPrice
								value={
									withVat ? p.lot.unit_cost_vnd_with_vat : p.lot.unit_cost_vnd
								}
								unit={unit}
							/>
						</div>
						<Link
							to="/lots/$lotId"
							params={{ lotId: p.lot.id }}
							className="font-mono text-xs text-muted-foreground hover:underline"
						>
							{p.lot.lot_code}
						</Link>
					</div>
				) : (
					<span className="text-muted-foreground">—</span>
				),
		}),
	]);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Lịch sử giá nhập</CardTitle>
				<CardDescription>
					{unit
						? `Giá tính theo ${unit.name.toLowerCase()} (${unit.code}), quy ra VND theo tỉ giá từng lần nhập. Giá vốn lô đã gồm chi phí phân bổ và điều chỉnh theo hoá đơn NCC.`
						: "Giá theo từng lần nhập kho đã ghi sổ."}
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="flex flex-wrap items-center gap-2">
					{canViewVendors && (
						<VendorFilter
							value={query.vendor_id}
							onChange={(vendor_id) => setQuery((q) => ({ ...q, vendor_id }))}
						/>
					)}
					<DateRangeFilter
						label="Ngày nhập"
						from={query.date_from}
						to={query.date_to}
						onChange={({ from, to }) =>
							setQuery((q) => ({ ...q, date_from: from, date_to: to }))
						}
					/>
					<div className="ml-auto">
						<VatSwitch id="item-price-with-vat" />
					</div>
				</div>
				<DataTable
					mobileCards
					columns={columns}
					data={history.data?.entries}
					getRowId={(p) => p.gr_line_id}
					isLoading={history.isPending}
					isFetching={history.isFetching}
					error={history.error}
					onRetry={() => history.refetch()}
					rowLink={(p) => ({
						to: "/goods-receipts/$grId",
						params: { grId: p.gr_id },
					})}
					emptyMessage="Chưa có lần nhập nào"
				/>
			</CardContent>
		</Card>
	);
}
