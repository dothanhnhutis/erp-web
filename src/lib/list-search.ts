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

/** Search param dạng enum: giá trị lạ trên URL bị bỏ qua */
export const enumSearch = <const T extends readonly [string, ...string[]]>(
	values: T,
) => z.enum(values).optional().catch(undefined);

/** `Route.useNavigate()` của trang danh sách (chỉ phần dùng để đổi search) */
type SearchNavigate<S> = (options: {
	search: (prev: S) => S;
	replace: boolean;
}) => unknown;

/**
 * Đổi search params của trang danh sách (thay URL hiện tại, không thêm lịch sử).
 * - `setSearch`: gộp patch (phân trang, sắp xếp).
 * - `setFilter`: gộp patch và về trang 1 (đổi bộ lọc).
 * Dùng: `const { setSearch, setFilter } = listSearchSetters<Search>(Route.useNavigate())`.
 */
export function listSearchSetters<S extends { page?: number }>(
	navigate: SearchNavigate<S>,
) {
	const setSearch = (patch: Partial<S>) =>
		navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
	const setFilter = (patch: Partial<S>) =>
		setSearch({ ...patch, page: undefined });
	return { setSearch, setFilter };
}

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 20;

// ----------------------------------------------------------------------------
// sort: `cột[:asc|desc],...` (cú pháp của erp-be)
// ----------------------------------------------------------------------------

/** Tối đa số cột sort một lần (MAX_SORT_KEYS của erp-be) */
export const MAX_SORT_KEYS = 3;

/** Một cột sort, cùng dạng `ColumnSort` của TanStack Table (`id` = tên cột phía BE) */
export type SortEntry = { id: string; desc: boolean };

/** `"code,created_at:desc"` → `[{id:"code",desc:false},{id:"created_at",desc:true}]` */
export function parseSort(sort: string | undefined): SortEntry[] {
	if (!sort) return [];
	return sort
		.split(",")
		.map((part) => part.trim())
		.filter(Boolean)
		.slice(0, MAX_SORT_KEYS)
		.map((part) => {
			const [id, dir] = part.split(":");
			return { id, desc: dir?.toLowerCase() === "desc" };
		});
}

/** Ngược lại của `parseSort`; mảng rỗng → `undefined` (bỏ `?sort=` khỏi URL) */
export function formatSort(entries: readonly SortEntry[]): string | undefined {
	if (entries.length === 0) return undefined;
	return entries
		.slice(0, MAX_SORT_KEYS)
		.map(({ id, desc }) => `${id}:${desc ? "desc" : "asc"}`)
		.join(",");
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

// ----------------------------------------------------------------------------
// Lọc có / không chung (`?has_coa=true|false`, `?expired=...`)
// ----------------------------------------------------------------------------

export const boolFilterSchema = activeSearchSchema;
export const toBoolFilter = toActiveFilter;

/** Lọc theo id trên URL (`?item_id=`); giá trị không phải UUID bị bỏ qua */
export const idSearchSchema = z.uuid().optional().catch(undefined);
