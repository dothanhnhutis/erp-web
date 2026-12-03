import {
	ArrowDownIcon,
	ArrowUpDownIcon,
	ArrowUpIcon,
	ChevronLeftIcon,
	ChevronRightIcon,
} from "lucide-react";
import type React from "react";
import type { Pagination } from "#/api/types";
import { Button } from "#/components/ui/button";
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
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { getErrorMessage } from "#/lib/form-errors";
import {
	getSortDirection,
	PAGE_SIZE_OPTIONS,
	toggleSort,
} from "#/lib/list-search";
import { cn } from "#/lib/utils";

export type DataTableColumn<T> = {
	id: string;
	header: React.ReactNode;
	cell: (row: T) => React.ReactNode;
	/** Tên cột sort phía BE (vd `created_at`). Không có = cột không sort được. */
	sortKey?: string;
	className?: string;
	headerClassName?: string;
};

type DataTableProps<T> = {
	columns: DataTableColumn<T>[];
	data: T[] | undefined;
	getRowId: (row: T) => string;
	isLoading?: boolean;
	/** Đang tải trang mới (giữ dữ liệu cũ trên màn hình) */
	isFetching?: boolean;
	pagination?: Pagination;
	sort?: string;
	onSortChange?: (sort: string | undefined) => void;
	onPageChange?: (page: number) => void;
	onPageSizeChange?: (pageSize: number) => void;
	onRowClick?: (row: T) => void;
	emptyMessage?: string;
	/** Lỗi tải dữ liệu (khi chưa có dữ liệu nào để hiển thị) */
	error?: unknown;
	onRetry?: () => void;
};

/**
 * Bảng danh sách phân trang / sắp xếp phía server (theo `Page<T>` của erp-be).
 * Trạng thái page/sort do route giữ trên URL, bảng chỉ báo thay đổi qua callback.
 */
export function DataTable<T>({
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
	onRowClick,
	emptyMessage = "Không có dữ liệu",
	error,
	onRetry,
}: DataTableProps<T>) {
	return (
		<div className="space-y-3">
			<div
				className={cn(
					"overflow-hidden rounded-2xl border transition-opacity",
					isFetching && !isLoading && "opacity-60",
				)}
			>
				<Table>
					<TableHeader>
						<TableRow>
							{columns.map((col) => (
								<TableHead key={col.id} className={col.headerClassName}>
									{col.sortKey && onSortChange ? (
										<SortButton
											label={col.header}
											direction={getSortDirection(sort, col.sortKey)}
											onClick={() =>
												onSortChange(toggleSort(sort, col.sortKey as string))
											}
										/>
									) : (
										col.header
									)}
								</TableHead>
							))}
						</TableRow>
					</TableHeader>
					<TableBody>
						{isLoading ? (
							Array.from({ length: 5 }, (_, i) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: hàng skeleton tĩnh
								<TableRow key={i}>
									{columns.map((col) => (
										<TableCell key={col.id}>
											<Skeleton className="h-4 w-full max-w-40" />
										</TableCell>
									))}
								</TableRow>
							))
						) : error && !data ? (
							<TableRow>
								<TableCell
									colSpan={columns.length}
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
						) : !data || data.length === 0 ? (
							<TableRow>
								<TableCell
									colSpan={columns.length}
									className="h-24 text-center text-muted-foreground"
								>
									{emptyMessage}
								</TableCell>
							</TableRow>
						) : (
							data.map((row) => (
								<TableRow
									key={getRowId(row)}
									className={cn(onRowClick && "cursor-pointer")}
									onClick={onRowClick ? () => onRowClick(row) : undefined}
								>
									{columns.map((col) => (
										<TableCell key={col.id} className={col.className}>
											{col.cell(row)}
										</TableCell>
									))}
								</TableRow>
							))
						)}
					</TableBody>
				</Table>
			</div>

			{pagination && (
				<DataTablePagination
					pagination={pagination}
					onPageChange={onPageChange}
					onPageSizeChange={onPageSizeChange}
				/>
			)}
		</div>
	);
}

function SortButton({
	label,
	direction,
	onClick,
}: {
	label: React.ReactNode;
	direction: "asc" | "desc" | undefined;
	onClick: () => void;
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
			aria-sort={
				direction === "asc"
					? "ascending"
					: direction === "desc"
						? "descending"
						: undefined
			}
		>
			{label}
			<Icon className={cn(!direction && "opacity-40")} />
		</Button>
	);
}

export function DataTablePagination({
	pagination,
	onPageChange,
	onPageSizeChange,
}: {
	pagination: Pagination;
	onPageChange?: (page: number) => void;
	onPageSizeChange?: (pageSize: number) => void;
}) {
	const { page, page_size, total, total_pages } = pagination;
	const from = total === 0 ? 0 : (page - 1) * page_size + 1;
	const to = Math.min(page * page_size, total);

	return (
		<div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
			<span>
				{from}–{to} / {total.toLocaleString("vi-VN")} dòng
			</span>
			<div className="flex items-center gap-2">
				{onPageSizeChange && (
					<Select
						value={String(page_size)}
						onValueChange={(value) => onPageSizeChange(Number(value))}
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
					disabled={page <= 1}
					onClick={() => onPageChange?.(page - 1)}
					aria-label="Trang trước"
				>
					<ChevronLeftIcon />
				</Button>
				<span className="min-w-20 text-center">
					Trang {page} / {Math.max(total_pages, 1)}
				</span>
				<Button
					variant="outline"
					size="icon-sm"
					disabled={page >= total_pages}
					onClick={() => onPageChange?.(page + 1)}
					aria-label="Trang sau"
				>
					<ChevronRightIcon />
				</Button>
			</div>
		</div>
	);
}
