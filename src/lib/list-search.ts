import * as z from "zod";

export const listSearchSchema = z.object({
	page: z.number().int().min(1).max(10_000).optional().catch(undefined),
	page_size: z.number().int().min(1).max(100).optional().catch(undefined),
	q: z.string().max(100).optional().catch(undefined),
	sort: z.string().max(200).optional().catch(undefined),
});

export type ListSearch = z.infer<typeof listSearchSchema>;

export const enumSearch = <const T extends readonly [string, ...string[]]>(
	values: T,
) => z.enum(values).optional().catch(undefined);

type SearchNavigate<S> = (options: {
	search: (prev: S) => S;
	replace: boolean;
}) => unknown;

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

export const MAX_SORT_KEYS = 3;

export type SortEntry = { id: string; desc: boolean };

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

export function formatSort(entries: readonly SortEntry[]): string | undefined {
	if (entries.length === 0) return undefined;
	return entries
		.slice(0, MAX_SORT_KEYS)
		.map(({ id, desc }) => `${id}:${desc ? "desc" : "asc"}`)
		.join(",");
}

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

export const boolFilterSchema = activeSearchSchema;
export const toBoolFilter = toActiveFilter;

export const idSearchSchema = z.uuid().optional().catch(undefined);
