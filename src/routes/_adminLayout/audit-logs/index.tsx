import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { GitCommitHorizontalIcon, HistoryIcon, XIcon } from "lucide-react";
import { useMemo } from "react";
import * as z from "zod";
import type { AuditLog } from "#/api/audit-log-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DateRangePicker } from "#/components/common/date-pickers";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import { Spinner } from "#/components/ui/spinner";
import { ActorText } from "#/features/audit-logs/components/actor-text";
import { AuditDetailDialog } from "#/features/audit-logs/components/audit-detail-dialog";
import {
	AUDIT_ACTIONS,
	auditActionMap,
	auditActionOptions,
	fieldLabel,
	SYSTEM_ACTOR,
} from "#/features/audit-logs/constants";
import { formatMoment } from "#/features/audit-logs/diff";
import {
	auditLogsQueryOptions,
	auditTablesQueryOptions,
} from "#/features/audit-logs/queries";
import { yearRange } from "#/features/audit-logs/range";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { UserFilter } from "#/features/users/components/user-filter";
import { useDialogState } from "#/hooks/use-dialog-state";
import { getErrorMessage } from "#/lib/form-errors";
import { enumSearch } from "#/lib/list-search";

const PAGE_LIMIT = 50;
const MAX_FIELDS = 4;

const dateSchema = z.iso.date().optional().catch(undefined);
const textSchema = z.string().max(255).optional().catch(undefined);
const searchSchema = z.object({
	table_name: textSchema,
	record_id: textSchema,
	action: enumSearch(AUDIT_ACTIONS),
	changed_by: z
		.union([z.literal(SYSTEM_ACTOR), z.uuid()])
		.optional()
		.catch(undefined),
	transaction_id: textSchema,
	from: dateSchema,
	to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/audit-logs/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "AUDIT_LOG_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchInfiniteQuery(
			auditLogsQueryOptions({ ...deps, limit: PAGE_LIMIT }),
		);
	},
	component: AuditLogsPage,
});

const col = createDataTableColumns<AuditLog>();
const columns = col.columns([
	col.accessor("changed_at", {
		header: "Thời điểm",
		meta: { className: "whitespace-nowrap tabular-nums" },
		cell: ({ getValue }) => formatMoment(getValue()),
	}),
	col.display({
		id: "actor",
		header: "Người thực hiện",
		meta: { className: "max-w-48 truncate" },
		cell: ({ row: { original: e } }) => <ActorText entry={e} />,
	}),
	col.accessor("action", {
		header: "Thao tác",
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={auditActionMap} />
		),
	}),
	col.display({
		id: "record",
		header: "Bản ghi",
		meta: { mobile: "title" },
		cell: ({ row: { original: e } }) => (
			<div className="max-w-80 min-w-0">
				<div className="truncate">{e.record_label ?? e.record_id}</div>
				<div className="truncate text-xs text-muted-foreground">
					{e.table_label}
				</div>
			</div>
		),
	}),
	col.accessor("changed_fields", {
		header: "Trường thay đổi",
		meta: { className: "max-w-72 text-xs text-muted-foreground" },
		cell: ({ row: { original: e } }) => {
			if (e.action !== "UPDATE") return "—";
			const names = e.changed_fields
				.filter((f) => f !== "updated_at" && f !== "revision")
				.map((f) => fieldLabel(f) ?? f);
			const more = names.length - MAX_FIELDS;
			return (
				<span className="line-clamp-2" title={names.join(", ")}>
					{names.slice(0, MAX_FIELDS).join(", ") || "—"}
					{more > 0 && ` và ${more} trường khác`}
				</span>
			);
		},
	}),
]);

function AuditLogsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const canFilterUser = usePermission("USER_VIEW");
	const dialog = useDialogState<AuditLog>();
	const tables = useQuery(auditTablesQueryOptions);
	const list = useInfiniteQuery(
		auditLogsQueryOptions({ ...search, limit: PAGE_LIMIT }),
	);
	const items = useMemo(
		() => list.data?.pages.flatMap((p) => p.items),
		[list.data],
	);
	const tableOptions = (tables.data ?? []).map((t) => ({
		value: t.table_name,
		label: t.label,
	}));

	const setFilter = (patch: Partial<Search>) =>
		navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
	const showOnly = (next: Search) => {
		dialog.onOpenChange(false);
		void navigate({ search: next });
	};
	const showTransaction = (e: AuditLog) =>
		showOnly({
			transaction_id: e.transaction_id ?? undefined,
			from: search.from,
			to: search.to,
		});
	const showRecord = (e: AuditLog) =>
		showOnly({
			table_name: e.table_name,
			record_id: e.record_id,
			...yearRange(),
		});

	const changedBy = search.changed_by;
	const byUser = changedBy !== SYSTEM_ACTOR ? changedBy : undefined;
	const first = items?.[0];
	const pinned = [
		search.transaction_id && {
			key: "transaction_id",
			label: `Giao dịch ${search.transaction_id}`,
			clear: { transaction_id: undefined },
		},
		search.record_id && {
			key: "record_id",
			label: `Bản ghi ${(first?.record_id === search.record_id && first.record_label) || search.record_id}`,
			clear: { record_id: undefined },
		},
		byUser &&
			!canFilterUser && {
				key: "changed_by",
				label: "Một người thực hiện",
				clear: { changed_by: undefined },
			},
	].filter((p) => !!p);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Nhật ký thay đổi"
				description="Ai đã thêm, sửa, xoá dữ liệu gì và khi nào. Mỗi lần xem tối đa 1 năm; nhật ký được giữ 5 năm."
			/>

			<div className="flex flex-wrap items-center gap-2">
				<DateRangePicker
					aria-label="Khoảng ngày"
					className="w-full sm:w-64"
					placeholder="7 ngày gần nhất"
					from={search.from}
					to={search.to}
					onChange={({ from, to }) => setFilter({ from, to })}
					clearable
				/>
				<FilterSelect
					value={search.table_name}
					onChange={(table_name) =>
						setFilter({ table_name, record_id: undefined })
					}
					options={tableOptions}
					allLabel="Mọi loại dữ liệu"
					className="w-60"
				/>
				<FilterSelect
					value={search.action}
					onChange={(action) => setFilter({ action })}
					options={auditActionOptions}
					allLabel="Mọi thao tác"
				/>
				<FilterSelect
					value={changedBy === SYSTEM_ACTOR ? SYSTEM_ACTOR : undefined}
					onChange={(changed_by) => setFilter({ changed_by })}
					options={[{ value: SYSTEM_ACTOR, label: "Chỉ hệ thống" }]}
					allLabel="Người dùng và hệ thống"
					className="w-56"
				/>
				{canFilterUser && (
					<UserFilter
						value={byUser}
						onChange={(changed_by) => setFilter({ changed_by })}
					/>
				)}
			</div>

			{pinned.length > 0 && (
				<div className="flex flex-wrap gap-2">
					{pinned.map((p) => (
						<Button
							key={p.key}
							variant="secondary"
							size="sm"
							className="h-auto max-w-full whitespace-normal"
							title="Bỏ bộ lọc này"
							onClick={() => setFilter(p.clear)}
						>
							<span className="min-w-0 text-left break-words">{p.label}</span>
							<XIcon />
						</Button>
					))}
				</div>
			)}

			<DataTable
				mobileCards
				columns={columns}
				data={items}
				getRowId={(e) => e.id}
				isLoading={list.isPending}
				isFetching={list.isFetching && !list.isFetchingNextPage}
				error={items ? undefined : list.error}
				onRetry={() => list.refetch()}
				onRowClick={dialog.openEdit}
				rowActions={(e) => [
					{
						label: "Lịch sử bản ghi này",
						icon: HistoryIcon,
						onSelect: () => showRecord(e),
					},
					!!e.transaction_id && {
						label: "Thay đổi cùng giao dịch",
						icon: GitCommitHorizontalIcon,
						onSelect: () => showTransaction(e),
					},
					copyAction("mã bản ghi", e.record_id),
				]}
				emptyMessage="Không có thay đổi nào khớp bộ lọc trong khoảng ngày này"
			/>

			{items && list.isError && (
				<p role="alert" className="text-center text-sm text-destructive">
					{getErrorMessage(list.error, "Không tải được nhật ký")}
				</p>
			)}
			{list.hasNextPage && (
				<div className="flex justify-center">
					<Button
						variant="outline"
						disabled={list.isFetchingNextPage}
						onClick={() => list.fetchNextPage()}
					>
						{list.isFetchingNextPage && <Spinner />}
						Tải thêm
					</Button>
				</div>
			)}

			{dialog.target && (
				<AuditDetailDialog
					key={dialog.key}
					entry={dialog.target}
					open={dialog.open}
					onOpenChange={dialog.onOpenChange}
					onShowRecord={showRecord}
					onShowTransaction={showTransaction}
				/>
			)}
		</div>
	);
}
