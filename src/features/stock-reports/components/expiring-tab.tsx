import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
	EllipsisVerticalIcon,
	PackageXIcon,
	SlidersHorizontalIcon,
} from "lucide-react";
import type { ExpiringLot } from "#/api/stock-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { usePermission } from "#/features/auth/permissions";
import { ItemFilter } from "#/features/items/components/item-filter";
import { itemTypeOptions } from "#/features/items/constants";
import { ItemCell, LotLink } from "#/features/stock-docs/components/line-cells";
import { lotStatusOptions } from "#/features/stock-docs/constants";
import { LocationFilter } from "#/features/warehouse/components/warehouse-filters";
import { formatMoney, formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { type AlertTabProps, toExpiringQuery } from "../alert-search";
import { expiringAlertsQueryOptions } from "../queries";
import { BalanceBins, DaysLeft, WithinDaysFilter } from "./alert-cells";
import { numberCell } from "./stock-card-table";

const expiredOptions = [
	{ value: "true", label: "Đã hết hạn" },
	{ value: "false", label: "Sắp hết hạn" },
] as const;

/** Xử lý lô hết hạn: xuất huỷ hoặc điều chỉnh giảm lý do "hết hạn" (điền sẵn lô) */
function ExpiringActions({ row }: { row: ExpiringLot }) {
	const canIssue = usePermission("STOCK_ISSUE_CREATE");
	const canAdjust = usePermission("STOCK_ADJUSTMENT_CREATE");
	const expired = row.days_left <= 0;
	if (!canIssue && !(canAdjust && expired)) return null;
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: chỉ chặn nổi bọt click
		// biome-ignore lint/a11y/useKeyWithClickEvents: chỉ chặn nổi bọt click
		<span onClick={(e) => e.stopPropagation()}>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button variant="ghost" size="icon-sm" aria-label="Xử lý lô" />
					}
				>
					<EllipsisVerticalIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-auto">
					{canIssue && (
						<DropdownMenuItem
							render={
								<Link
									to="/stock-issues/new"
									search={{ lot_id: row.lot.id, issue_type: "SCRAP" }}
								/>
							}
						>
							<PackageXIcon />
							Xuất huỷ
						</DropdownMenuItem>
					)}
					{canAdjust && expired && (
						<DropdownMenuItem
							render={
								<Link
									to="/stock-adjustments/new"
									search={{ lot_id: row.lot.id, reason: "EXPIRED" }}
								/>
							}
						>
							<SlidersHorizontalIcon />
							Điều chỉnh giảm (hết hạn)
						</DropdownMenuItem>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
		</span>
	);
}

const col = createDataTableColumns<ExpiringLot>();
const columns = col.columns([
	col.display({
		id: "item",
		header: "Hàng hoá",
		cell: ({ row: { original: r } }) => <ItemCell item={r.item} />,
	}),
	col.display({
		id: "lot",
		header: "Lô",
		cell: ({ row: { original: r } }) => (
			<LotLink lot={r.lot} status={r.lot.status} />
		),
	}),
	col.display({
		id: "expiry",
		header: "Hạn dùng",
		cell: ({ row: { original: r } }) => (
			<div className="flex flex-col items-start gap-1">
				<span className="whitespace-nowrap">
					{formatPartialDate(r.lot.expiry_date)}
				</span>
				<DaysLeft days={r.days_left} overdueLabel="Đã hết hạn" />
			</div>
		),
	}),
	col.accessor("warning_days", {
		header: "Ngưỡng",
		meta: {
			...numberCell,
			className: `${numberCell.className} text-muted-foreground`,
		},
		cell: ({ getValue }) => `${getValue()} ngày`,
	}),
	col.accessor("qty_base", {
		header: "Tồn",
		meta: numberCell,
		cell: ({ row: { original: r } }) =>
			`${formatNumber(r.qty_base)} ${r.item.base_uom_code}`,
	}),
	col.accessor("value_vnd", {
		header: "Giá trị",
		meta: numberCell,
		cell: ({ getValue }) => formatMoney(getValue(), "VND"),
	}),
	col.display({
		id: "bins",
		header: "Vị trí",
		cell: ({ row: { original: r } }) => (
			<BalanceBins balances={r.balances} uom={r.item.base_uom_code} />
		),
	}),
	col.display({
		id: "actions",
		meta: { className: "w-10" },
		cell: ({ row: { original: r } }) => <ExpiringActions row={r} />,
	}),
]);

/** Lô sắp / đã hết hạn còn tồn (gần hết hạn nhất trước) */
export function ExpiringTab({
	search,
	onFilter,
	onSearch,
	defaultDays,
}: AlertTabProps & {
	/** Ngưỡng mặc định của hệ thống (hàng không đặt ngưỡng riêng) */
	defaultDays?: number;
}) {
	const navigate = useNavigate();
	const list = useQuery(expiringAlertsQueryOptions(toExpiringQuery(search)));

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-2">
				<WithinDaysFilter
					value={search.within_days}
					onChange={(within_days) => onFilter({ within_days })}
					placeholder={defaultDays ? String(defaultDays) : "mặc định"}
				/>
				<FilterSelect
					value={search.expired}
					onChange={(expired) => onFilter({ expired })}
					options={expiredOptions}
					allLabel="Đã + sắp hết hạn"
				/>
				<LocationFilter
					value={search.location_id}
					onChange={(location_id) => onFilter({ location_id })}
				/>
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => onFilter({ item_id })}
				/>
				<FilterSelect
					value={search.item_type}
					onChange={(item_type) => onFilter({ item_type })}
					options={itemTypeOptions}
					allLabel="Mọi loại hàng"
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => onFilter({ status })}
					options={lotStatusOptions}
					allLabel="Mọi trạng thái QC"
				/>
			</div>
			<p className="text-sm text-muted-foreground">
				Bỏ trống số ngày: mỗi hàng dùng ngưỡng cảnh báo riêng (đặt trong danh
				mục hàng hoá), không có thì dùng ngưỡng mặc định
				{defaultDays ? ` ${defaultDays} ngày` : ""}.
			</p>
			<DataTable
				columns={columns}
				data={list.data?.items}
				getRowId={(r) => r.lot.id}
				isLoading={list.isPending}
				isFetching={list.isFetching}
				error={list.error}
				onRetry={() => list.refetch()}
				pagination={list.data?.pagination}
				onPageChange={(page) => onSearch({ page })}
				onPageSizeChange={(page_size) =>
					onSearch({ page_size, page: undefined })
				}
				onRowClick={(r) =>
					navigate({ to: "/lots/$lotId", params: { lotId: r.lot.id } })
				}
				emptyMessage="Không có lô nào sắp hoặc đã hết hạn còn tồn"
			/>
		</div>
	);
}
