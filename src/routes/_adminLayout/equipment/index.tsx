import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { Equipment } from "#/api/equipment-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { EquipmentDialog } from "#/features/equipment/components/equipment-dialog";
import {
	EQUIPMENT_KINDS,
	equipmentKindLabels,
	equipmentKindOptions,
	equipmentState,
	equipmentStateMap,
} from "#/features/equipment/constants";
import { equipmentListQueryOptions } from "#/features/equipment/queries";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatDateTime } from "#/lib/format";
import {
	activeSearchSchema,
	enumSearch,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";
import { formatPartialDate } from "#/lib/partial-date";

const searchSchema = listSearchSchema.omit({ sort: true }).extend({
	kind: enumSearch(EQUIPMENT_KINDS),
	is_active: activeSearchSchema,
	attention: z.literal("true").optional().catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/equipment/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, [
			"STOCK_VIEW",
			"PRODUCTION_ORDER_VIEW",
		]),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(equipmentListQueryOptions(deps));
	},
	component: EquipmentPage,
});

const col = createDataTableColumns<Equipment>();
const columns = col.columns([
	col.accessor("code", {
		header: "Mã",
		meta: { className: "font-mono whitespace-nowrap" },
	}),
	col.accessor("name", {
		header: "Tên",
		meta: { className: "whitespace-normal" },
	}),
	col.accessor("kind", {
		header: "Loại",
		cell: ({ getValue }) => equipmentKindLabels[getValue()],
	}),
	col.accessor("location", {
		header: "Nơi đặt",
		meta: { className: "whitespace-normal" },
	}),
	col.accessor("last_cleaned_at", {
		header: "Vệ sinh gần nhất",
		cell: ({ getValue }) => formatDateTime(getValue()),
	}),
	col.accessor("calibration_due_on", {
		header: "Hạn hiệu chuẩn",
		cell: ({ getValue }) => formatPartialDate(getValue()),
	}),
	col.accessor("maintenance_due_on", {
		header: "Hạn bảo trì",
		cell: ({ getValue }) => formatPartialDate(getValue()),
	}),
	col.display({
		id: "state",
		header: "Tình trạng",
		cell: ({ row: { original } }) => (
			<StatusBadge status={equipmentState(original)} map={equipmentStateMap} />
		),
	}),
]);

type Preset = "active" | "attention" | "off";

const presets: Record<Preset, Pick<Search, "is_active" | "attention">> = {
	active: { is_active: undefined, attention: undefined },
	attention: { is_active: undefined, attention: "true" },
	off: { is_active: "false", attention: undefined },
};

function EquipmentPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(equipmentListQueryOptions(search));
	const canManage = usePermission("LOT_QC");
	const dialog = useDialogState<never>();
	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const preset: Preset = search.attention
		? "attention"
		: search.is_active === "false"
			? "off"
			: "active";
	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Thiết bị, phòng"
				description="Máy, cân, dụng cụ đo và phòng sản xuất, kèm nhật ký vệ sinh, theo dõi, hiệu chuẩn, bảo trì."
				actions={
					canManage && (
						<Button onClick={dialog.openCreate}>
							<PlusIcon />
							Thêm thiết bị
						</Button>
					)
				}
			/>
			<Tabs
				value={preset}
				onValueChange={(next) => setFilter(presets[next as Preset])}
			>
				<TabsList>
					<TabsTrigger value="active">Tất cả</TabsTrigger>
					<TabsTrigger value="attention">Cần xử lý</TabsTrigger>
					<TabsTrigger value="off">Ngưng dùng</TabsTrigger>
				</TabsList>
			</Tabs>
			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-80"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm mã, tên, nơi đặt..."
				/>
				<FilterSelect
					value={search.kind}
					onChange={(kind) => setFilter({ kind })}
					options={equipmentKindOptions}
					allLabel="Mọi loại"
				/>
			</div>
			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(e) => e.id}
				isLoading={list.isPending}
				isFetching={list.isFetching}
				error={list.error}
				onRetry={() => list.refetch()}
				pagination={list.data?.pagination}
				onPageChange={(page) => setSearch({ page })}
				onPageSizeChange={(page_size) =>
					setSearch({ page_size, page: undefined })
				}
				rowLink={(e) => ({
					to: "/equipment/$equipmentId",
					params: { equipmentId: e.id },
				})}
				emptyMessage="Không có thiết bị nào khớp bộ lọc"
			/>
			<EquipmentDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				onSaved={(e) =>
					navigate({
						to: "/equipment/$equipmentId",
						params: { equipmentId: e.id },
					})
				}
			/>
		</div>
	);
}
