import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { RetestDueLot } from "#/api/stock-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { ItemFilter } from "#/features/items/components/item-filter";
import { itemTypeOptions } from "#/features/items/constants";
import { ItemCell, LotLink } from "#/features/stock-docs/components/line-cells";
import { LocationFilter } from "#/features/warehouse/components/warehouse-filters";
import { formatDate, formatMoney, formatNumber } from "#/lib/format";
import { type AlertTabProps, toRetestQuery } from "../alert-search";
import { retestAlertsQueryOptions } from "../queries";
import { BalanceBins, DaysLeft, WithinDaysFilter } from "./alert-cells";
import { numberCell } from "./stock-card-table";

const col = createDataTableColumns<RetestDueLot>();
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
	col.accessor("retest_date", {
		header: "Ngày kiểm lại",
		cell: ({ row: { original: r } }) => (
			<div className="flex flex-col items-start gap-1">
				<span className="whitespace-nowrap">{formatDate(r.retest_date)}</span>
				<DaysLeft days={r.days_left} overdueLabel="Quá hạn" />
			</div>
		),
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
]);

/** Lô đã duyệt còn tồn, đến / sắp đến ngày kiểm lại → mở lô để QC xử lý */
export function RetestTab({
	search,
	onFilter,
	onSearch,
	defaultDays,
}: AlertTabProps & { defaultDays?: number }) {
	const navigate = useNavigate();
	const list = useQuery(retestAlertsQueryOptions(toRetestQuery(search)));

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-2">
				<WithinDaysFilter
					value={search.within_days}
					onChange={(within_days) => onFilter({ within_days })}
					placeholder={defaultDays ? String(defaultDays) : "mặc định"}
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
			</div>
			<p className="text-sm text-muted-foreground">
				Mở lô để xử lý sau khi kiểm lại: đặt ngày kiểm lại mới, hoặc chuyển sang
				tạm giữ / không đạt.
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
				emptyMessage="Không có lô nào đến hạn kiểm lại"
			/>
		</div>
	);
}
