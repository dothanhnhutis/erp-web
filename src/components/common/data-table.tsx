import {
	type NavigateOptions,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import {
	type ColumnDef,
	createColumnHelper,
	functionalUpdate,
	metaHelper,
	type PaginationState,
	type RowData,
	type RowSelectionState,
	rowPaginationFeature,
	rowSelectionFeature,
	rowSortingFeature,
	type SortingState,
	tableFeatures,
	type Updater,
	useTable,
} from "@tanstack/react-table";
import {
	ArrowDownIcon,
	ArrowUpDownIcon,
	ArrowUpIcon,
	ChevronLeftIcon,
	ChevronRightIcon,
	CopyIcon,
	ExternalLinkIcon,
	LinkIcon,
	type LucideIcon,
	PanelRightOpenIcon,
} from "lucide-react";
import type React from "react";
import { Fragment, useMemo, useState } from "react";
import type { Pagination } from "#/api/types";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "#/components/ui/context-menu";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Skeleton } from "#/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { toast } from "#/components/ui/toast";
import { getErrorMessage } from "#/lib/form-errors";
import {
	formatSort,
	MAX_SORT_KEYS,
	PAGE_SIZE_OPTIONS,
	parseSort,
} from "#/lib/list-search";
import { cn } from "#/lib/utils";

export type DataTableColumnMeta = {
	className?: string;
	headerClassName?: string;
	footerClassName?: string;
	mobile?: "title" | "hidden";
};

export const dataTableFeatures = tableFeatures({
	rowSortingFeature,
	rowPaginationFeature,
	rowSelectionFeature,
	columnMeta: metaHelper<DataTableColumnMeta>(),
});

export type DataTableFeatures = typeof dataTableFeatures;

export type DataTableColumnDef<T extends RowData> = ColumnDef<
	DataTableFeatures,
	T,
	// biome-ignore lint/suspicious/noExplicitAny: mỗi cột có TValue riêng
	any
>;

export const createDataTableColumns = <T extends RowData>() =>
	createColumnHelper<DataTableFeatures, T>();

export function selectionColumn<T extends RowData>(): DataTableColumnDef<T> {
	return createColumnHelper<DataTableFeatures, T>().display({
		id: "_select",
		meta: { className: "w-10", headerClassName: "w-10" },
		header: ({ table }) => (
			<Checkbox
				aria-label="Chọn tất cả"
				checked={table.getIsAllPageRowsSelected()}
				indeterminate={
					table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()
				}
				onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked)}
			/>
		),
		cell: ({ row }) => (
			// biome-ignore lint/a11y/noStaticElementInteractions: chỉ chặn nổi bọt click
			// biome-ignore lint/a11y/useKeyWithClickEvents: chỉ chặn nổi bọt click
			<span onClick={(e) => e.stopPropagation()}>
				<Checkbox
					aria-label="Chọn dòng"
					checked={row.getIsSelected()}
					disabled={!row.getCanSelect()}
					onCheckedChange={(checked) => row.toggleSelected(checked)}
				/>
			</span>
		),
	});
}

export type RowAction = {
	label: string;
	icon?: LucideIcon;
	onSelect: () => void;
	variant?: "default" | "destructive";
	disabled?: boolean;
	separated?: boolean;
};

type DataTableProps<T extends RowData> = {
	columns: DataTableColumnDef<T>[];
	data: T[] | undefined;
	getRowId: (row: T) => string;
	isLoading?: boolean;
	isFetching?: boolean;
	pagination?: Pagination;
	sort?: string;
	onSortChange?: (sort: string | undefined) => void;
	onPageChange?: (page: number) => void;
	onPageSizeChange?: (pageSize: number) => void;
	rowLink?: (row: T) => NavigateOptions;
	onRowClick?: (row: T) => void;
	rowProps?: (index: number) => React.ComponentProps<"tr">;
	rowActions?: (row: T) => (RowAction | null | false | undefined)[];
	groupBy?: (row: T) => string | null;
	renderGroup?: (key: string, rows: T[]) => React.ReactNode;
	rowSelection?: RowSelectionState;
	onRowSelectionChange?: (selection: RowSelectionState) => void;
	enableRowSelection?: boolean | ((row: T) => boolean);
	extraRows?: (columnIds: string[]) => React.ReactNode;
	emptyMessage?: string;
	error?: unknown;
	onRetry?: () => void;
	mobileCards?: boolean;
	className?: string;
};

const EMPTY_ROWS: never[] = [];
const NO_SELECTION: RowSelectionState = {};

export function DataTable<T extends RowData>({
	columns,
	data,
	getRowId,
	isLoading,
	isFetching,
	pagination,
	sort,
	onSortChange,
	onPageChange,
	onPageSizeChange,
	rowLink,
	onRowClick,
	rowProps,
	rowActions,
	groupBy,
	renderGroup,
	rowSelection,
	onRowSelectionChange,
	enableRowSelection,
	extraRows,
	emptyMessage = "Không có dữ liệu",
	error,
	onRetry,
	mobileCards,
	className,
}: DataTableProps<T>) {
	const sorting = useMemo<SortingState>(() => parseSort(sort), [sort]);
	const paginationState = useMemo<PaginationState>(
		() => ({
			pageIndex: (pagination?.page ?? 1) - 1,
			pageSize: pagination?.page_size ?? data?.length ?? 0,
		}),
		[pagination?.page, pagination?.page_size, data?.length],
	);

	const table = useTable({
		features: dataTableFeatures,
		columns,
		data: data ?? EMPTY_ROWS,
		getRowId: (row) => getRowId(row),
		defaultColumn: { enableSorting: false },
		manualSorting: true,
		manualPagination: true,
		rowCount: pagination?.total ?? data?.length ?? 0,
		enableSorting: !!onSortChange,
		enableMultiSort: true,
		maxMultiSortColCount: MAX_SORT_KEYS,
		sortDescFirst: false,
		enableRowSelection: enableRowSelection
			? enableRowSelection === true
				? true
				: (row) => enableRowSelection(row.original)
			: false,
		state: {
			sorting,
			pagination: paginationState,
			rowSelection: rowSelection ?? NO_SELECTION,
		},
		onSortingChange: (updater: Updater<SortingState>) =>
			onSortChange?.(formatSort(functionalUpdate(updater, sorting))),
		onPaginationChange: (updater: Updater<PaginationState>) => {
			const next = functionalUpdate(updater, paginationState);
			if (next.pageSize !== paginationState.pageSize) {
				onPageSizeChange?.(next.pageSize);
			} else if (next.pageIndex !== paginationState.pageIndex) {
				onPageChange?.(next.pageIndex + 1);
			}
		},
		onRowSelectionChange: (updater: Updater<RowSelectionState>) =>
			onRowSelectionChange?.(
				functionalUpdate(updater, rowSelection ?? NO_SELECTION),
			),
	});

	const rows = table.getRowModel().rows;
	const groupAt = (index: number) => {
		const key = groupBy?.(rows[index].original);
		if (!key || (index > 0 && groupBy?.(rows[index - 1].original) === key))
			return null;
		return (
			<TableRow className="bg-muted/50">
				<TableHead scope="rowgroup" colSpan={leafColumns.length}>
					{renderGroup?.(
						key,
						rows.map((r) => r.original).filter((r) => groupBy?.(r) === key),
					) ?? key}
				</TableHead>
			</TableRow>
		);
	};

	const navigate = useNavigate();
	const router = useRouter();
	const canOpen = !!rowLink || !!onRowClick;
	const hrefOf = (row: T) =>
		rowLink ? router.buildLocation(rowLink(row)).href : undefined;
	const openRow = (row: T, newTab = false) => {
		const href = hrefOf(row);
		if (newTab && href) window.open(href, "_blank", "noopener");
		else if (rowLink) void navigate(rowLink(row));
		else onRowClick?.(row);
	};
	const [menuRow, setMenuRow] = useState<T | null>(null);
	const extraActions = (menuRow && rowActions?.(menuRow).filter(Boolean)) as
		| RowAction[]
		| undefined;
	const hasMenu = canOpen || !!rowActions;
	const menu = menuRow && (
		<ContextMenuContent className="min-w-52">
			{rowLink && (
				<>
					<ContextMenuItem onClick={() => openRow(menuRow)}>
						<PanelRightOpenIcon />
						Mở chi tiết
					</ContextMenuItem>
					<ContextMenuItem onClick={() => openRow(menuRow, true)}>
						<ExternalLinkIcon />
						Mở trong tab mới
					</ContextMenuItem>
					<ContextMenuItem
						onClick={async () => {
							const href = hrefOf(menuRow);
							if (!href) return;
							await navigator.clipboard.writeText(
								new URL(href, window.location.origin).toString(),
							);
							toast.add({ type: "success", title: "Đã sao chép đường dẫn" });
						}}
					>
						<LinkIcon />
						Sao chép đường dẫn
					</ContextMenuItem>
				</>
			)}
			{!rowLink && onRowClick && (
				<ContextMenuItem onClick={() => onRowClick(menuRow)}>
					<PanelRightOpenIcon />
					Mở
				</ContextMenuItem>
			)}
			{extraActions?.map((action, i) => (
				<span key={action.label} className="contents">
					{(action.separated || (i === 0 && canOpen)) && (
						<ContextMenuSeparator />
					)}
					<ContextMenuItem
						variant={action.variant}
						disabled={action.disabled}
						onClick={action.onSelect}
					>
						{action.icon && <action.icon />}
						{action.label}
					</ContextMenuItem>
				</span>
			))}
		</ContextMenuContent>
	);
	const leafColumns = table.getAllLeafColumns();
	const hasFooter = leafColumns.some((col) => col.columnDef.footer);
	const multiSort = sorting.length > 1;

	return (
		<div className={cn("space-y-3", className)}>
			<div
				className={cn(
					"overflow-hidden rounded-2xl border transition-opacity",
					isFetching && !isLoading && "opacity-60",
					mobileCards && "hidden md:block",
				)}
			>
				<Table>
					<TableHeader>
						{table.getHeaderGroups().map((group) => (
							<TableRow key={group.id}>
								{group.headers.map((header) => {
									const column = header.column;
									const direction = column.getIsSorted();
									return (
										<TableHead
											key={header.id}
											colSpan={header.colSpan}
											className={column.columnDef.meta?.headerClassName}
											aria-sort={
												direction === "asc"
													? "ascending"
													: direction === "desc"
														? "descending"
														: undefined
											}
										>
											{header.isPlaceholder ? null : column.getCanSort() ? (
												<SortButton
													direction={direction}
													index={
														multiSort && direction
															? column.getSortIndex() + 1
															: undefined
													}
													onClick={column.getToggleSortingHandler()}
												>
													<table.FlexRender header={header} />
												</SortButton>
											) : (
												<table.FlexRender header={header} />
											)}
										</TableHead>
									);
								})}
							</TableRow>
						))}
					</TableHeader>
					<TableBodyWithMenu menu={hasMenu ? menu : undefined}>
						{isLoading ? (
							Array.from({ length: 5 }, (_, i) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: hàng skeleton tĩnh
								<TableRow key={i}>
									{leafColumns.map((col) => (
										<TableCell key={col.id}>
											<Skeleton className="h-4 w-full max-w-40" />
										</TableCell>
									))}
								</TableRow>
							))
						) : error && !data ? (
							<TableRow>
								<TableCell
									colSpan={leafColumns.length}
									className="h-24 text-center text-destructive"
								>
									<div className="flex flex-col items-center gap-2">
										{getErrorMessage(error, "Không tải được dữ liệu")}
										{onRetry && (
											<Button variant="outline" size="sm" onClick={onRetry}>
												Thử lại
											</Button>
										)}
									</div>
								</TableCell>
							</TableRow>
						) : rows.length === 0 && !extraRows ? (
							<TableRow>
								<TableCell
									colSpan={leafColumns.length}
									className="h-24 text-center text-muted-foreground"
								>
									{emptyMessage}
								</TableCell>
							</TableRow>
						) : (
							rows.map((row, index) => (
								<Fragment key={row.id}>
									{groupAt(index)}
									<TableRow
										{...rowProps?.(index)}
										data-state={row.getIsSelected() ? "selected" : undefined}
										className={cn(
											canOpen && "cursor-pointer",
											rowProps?.(index).className,
										)}
										title={
											canOpen
												? "Nhấp đúp để mở · chuột phải để xem thao tác"
												: undefined
										}
										onClick={
											rowLink
												? (e) => {
														if (e.ctrlKey || e.metaKey)
															openRow(row.original, true);
													}
												: undefined
										}
										onDoubleClick={
											canOpen
												? () => {
														window.getSelection()?.removeAllRanges();
														openRow(row.original);
													}
												: undefined
										}
										onContextMenu={
											hasMenu ? () => setMenuRow(row.original) : undefined
										}
									>
										{row.getAllCells().map((cell) => (
											<TableCell
												key={cell.id}
												className={cell.column.columnDef.meta?.className}
											>
												<table.FlexRender cell={cell} />
											</TableCell>
										))}
									</TableRow>
								</Fragment>
							))
						)}
						{!isLoading && extraRows?.(leafColumns.map((c) => c.id))}
					</TableBodyWithMenu>
					{hasFooter && !isLoading && rows.length > 0 && (
						<TableFooter>
							{table.getFooterGroups().map((group) => (
								<TableRow key={group.id}>
									{group.headers.map((header) => (
										<TableCell
											key={header.id}
											colSpan={header.colSpan}
											className={header.column.columnDef.meta?.footerClassName}
										>
											{header.isPlaceholder ? null : (
												<table.FlexRender footer={header} />
											)}
										</TableCell>
									))}
								</TableRow>
							))}
						</TableFooter>
					)}
				</Table>
			</div>

			{mobileCards && (
				<div
					className={cn(
						"space-y-2 transition-opacity md:hidden",
						isFetching && !isLoading && "opacity-60",
					)}
				>
					{isLoading ? (
						Array.from({ length: 3 }, (_, i) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: thẻ skeleton tĩnh
							<Skeleton key={i} className="h-24 w-full rounded-2xl" />
						))
					) : error && !data ? (
						<div className="flex flex-col items-center gap-2 rounded-2xl border p-6 text-center text-sm text-destructive">
							{getErrorMessage(error, "Không tải được dữ liệu")}
							{onRetry && (
								<Button variant="outline" size="sm" onClick={onRetry}>
									Thử lại
								</Button>
							)}
						</div>
					) : rows.length === 0 ? (
						<div className="rounded-2xl border p-6 text-center text-sm text-muted-foreground">
							{emptyMessage}
						</div>
					) : (
						rows.map((row) => {
							const cells = row
								.getAllCells()
								.filter((c) => c.column.columnDef.meta?.mobile !== "hidden");
							const select = cells.find((c) => c.column.id === "_select");
							const fields = cells.filter((c) => c.column.id !== "_select");
							const title =
								fields.find(
									(c) => c.column.columnDef.meta?.mobile === "title",
								) ?? fields[0];
							return (
								// biome-ignore lint/a11y/noStaticElementInteractions: giống dòng bảng; mở chi tiết bằng chuột / chạm
								// biome-ignore lint/a11y/useKeyWithClickEvents: như trên
								<div
									key={row.id}
									data-state={row.getIsSelected() ? "selected" : undefined}
									className={cn(
										"space-y-2 rounded-2xl border p-3 text-sm data-[state=selected]:bg-muted",
										canOpen && "cursor-pointer active:bg-muted/50",
									)}
									onClick={canOpen ? () => openRow(row.original) : undefined}
								>
									<div className="flex items-start gap-2">
										{select && <table.FlexRender cell={select} />}
										<div className="min-w-0 flex-1">
											{title && <table.FlexRender cell={title} />}
										</div>
									</div>
									<dl className="space-y-1.5">
										{fields
											.filter((c) => c !== title)
											.map((cell) => {
												const header = cell.column.columnDef.header;
												return (
													<div
														key={cell.id}
														className="flex items-start justify-between gap-3"
													>
														<dt className="shrink-0 text-xs text-muted-foreground">
															{typeof header === "string" ? header : ""}
														</dt>
														<dd className="min-w-0 text-right">
															<table.FlexRender cell={cell} />
														</dd>
													</div>
												);
											})}
									</dl>
								</div>
							);
						})
					)}
				</div>
			)}

			{pagination && (
				<div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
					<PaginationSummary pagination={pagination} />
					<div className="flex items-center gap-2">
						{onPageSizeChange && (
							<Select
								value={String(pagination.page_size)}
								onValueChange={(value) => table.setPageSize(Number(value))}
								items={PAGE_SIZE_OPTIONS.map((size) => ({
									value: String(size),
									label: `${size} / trang`,
								}))}
							>
								<SelectTrigger size="sm" className="w-28">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{PAGE_SIZE_OPTIONS.map((size) => (
										<SelectItem key={size} value={String(size)}>
											{size} / trang
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						)}
						<Button
							variant="outline"
							size="icon-sm"
							disabled={!table.getCanPreviousPage()}
							onClick={() => table.previousPage()}
							aria-label="Trang trước"
						>
							<ChevronLeftIcon />
						</Button>
						<span className="min-w-20 text-center">
							Trang {pagination.page} / {Math.max(table.getPageCount(), 1)}
						</span>
						<Button
							variant="outline"
							size="icon-sm"
							disabled={!table.getCanNextPage()}
							onClick={() => table.nextPage()}
							aria-label="Trang sau"
						>
							<ChevronRightIcon />
						</Button>
					</div>
				</div>
			)}
		</div>
	);
}

function PaginationSummary({ pagination }: { pagination: Pagination }) {
	const { page, page_size, total } = pagination;
	const from = total === 0 ? 0 : (page - 1) * page_size + 1;
	const to = Math.min(page * page_size, total);
	return (
		<span>
			{from}–{to} / {total.toLocaleString("vi-VN")} dòng
		</span>
	);
}

function SortButton({
	direction,
	index,
	onClick,
	children,
}: {
	direction: false | "asc" | "desc";
	index?: number;
	onClick?: (event: unknown) => void;
	children: React.ReactNode;
}) {
	const Icon =
		direction === "asc"
			? ArrowUpIcon
			: direction === "desc"
				? ArrowDownIcon
				: ArrowUpDownIcon;
	return (
		<Button
			variant="ghost"
			size="sm"
			className="-ml-3"
			onClick={onClick}
			title="Giữ Shift khi bấm để sắp xếp theo nhiều cột"
		>
			{children}
			<Icon className={cn(!direction && "opacity-40")} />
			{index !== undefined && (
				<span className="text-[10px] text-muted-foreground tabular-nums">
					{index}
				</span>
			)}
		</Button>
	);
}

function TableBodyWithMenu({
	menu,
	children,
}: {
	menu: React.ReactNode | undefined;
	children: React.ReactNode;
}) {
	if (menu === undefined) return <TableBody>{children}</TableBody>;
	return (
		<ContextMenu>
			<ContextMenuTrigger className="select-text" render={<TableBody />}>
				{children}
			</ContextMenuTrigger>
			{menu}
		</ContextMenu>
	);
}

export function copyAction(label: string, text: string): RowAction {
	return {
		label: `Sao chép ${label}`,
		icon: CopyIcon,
		onSelect: async () => {
			await navigator.clipboard.writeText(text);
			toast.add({ type: "success", title: `Đã sao chép ${text}` });
		},
	};
}
