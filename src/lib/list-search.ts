import * as z from "zod";

/**
 * Search params chung cho trang danh sách (lưu trên URL để giữ được khi F5 / chia sẻ link).
 * Dùng: `validateSearch: listSearchSchema.extend({ status: ... })`.
 * Giá trị sai (vd `?page=abc`) bị bỏ qua thay vì làm hỏng trang.
 */
export const listSearchSchema = z.object({
	page: z.number().int().min(1).max(10_000).optional().catch(undefined),
	page_size: z.number().int().min(1).max(100).optional().catch(undefined),
	q: z.string().max(100).optional().catch(undefined),
	sort: z.string().max(200).optional().catch(undefined),
});

export type ListSearch = z.infer<typeof listSearchSchema>;

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 20;

// ----------------------------------------------------------------------------
// sort: `cột[:asc|desc],...` (cú pháp của erp-be)
// ----------------------------------------------------------------------------

export type SortDirection = "asc" | "desc";

/** Hướng sort hiện tại của một cột (chỉ xét cột ưu tiên đầu tiên) */
export function getSortDirection(
	sort: string | undefined,
	column: string,
): SortDirection | undefined {
	const first = sort?.split(",")[0]?.trim();
	if (!first) return undefined;
	const [name, dir] = first.split(":");
	if (name !== column) return undefined;
	return dir === "desc" ? "desc" : "asc";
}

/** Bấm vào tiêu đề cột: chưa sort → tăng dần → giảm dần → bỏ sort */
export function toggleSort(
	sort: string | undefined,
	column: string,
): string | undefined {
	const current = getSortDirection(sort, column);
	if (!current) return `${column}:asc`;
	if (current === "asc") return `${column}:desc`;
	return undefined;
}

// ----------------------------------------------------------------------------
// Lọc bật/tắt cho danh mục: `?active=true|false` ↔ `is_active` của BE
// ----------------------------------------------------------------------------

export const activeSearchSchema = z
	.enum(["true", "false"])
	.optional()
	.catch(undefined);

export const activeFilterOptions = [
	{ value: "true", label: "Đang dùng" },
	{ value: "false", label: "Đã tắt" },
] as const;

export function toActiveFilter(value: "true" | "false" | undefined) {
	return value === undefined ? undefined : value === "true";
}
