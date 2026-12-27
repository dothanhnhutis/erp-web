import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { useMemo } from "react";
import * as z from "zod";
import type { CaseRecord } from "#/api/case-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SCROLL_TABS_LIST } from "#/components/common/scroll-tabs";
import { SearchInput } from "#/components/common/search-input";
import { buttonVariants } from "#/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { usePermission } from "#/features/auth/permissions";
import { userName } from "#/lib/format";
import {
	enumSearch,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";
import { CaseStatusBadge, CaseValue } from "./case-view";
import { fieldsOf } from "./fields";
import {
	CASE_SEVERITIES,
	CASE_STATUSES,
	type CaseKind,
	DOCUMENT_CATEGORIES,
} from "./kinds";
import { caseListQueryOptions } from "./queries";

export const caseSearchSchema = listSearchSchema.omit({ sort: true }).extend({
	status: enumSearch(CASE_STATUSES),
	severity: enumSearch(CASE_SEVERITIES),
	category: enumSearch(DOCUMENT_CATEGORIES),
	current: z.literal("true").optional().catch(undefined),
});
export type CaseSearch = z.infer<typeof caseSearchSchema>;

const col = createDataTableColumns<CaseRecord>();

const kindColumns = (kind: CaseKind) =>
	col.columns([
		col.accessor("doc_number", {
			header: "Số phiếu",
			meta: { className: "font-mono whitespace-nowrap" },
		}),
		...kind.columns.flatMap((name) => {
			const def = fieldsOf(kind.sections).find((f) => f.name === name);
			if (!def) return [];
			return col.display({
				id: name,
				header: def.label,
				meta: {
					className:
						def.kind === "date" ? "whitespace-nowrap" : "whitespace-normal",
				},
				cell: ({ row: { original } }) => (
					<CaseValue def={def} value={original[name]} />
				),
			});
		}),
		col.accessor("status", {
			header: "Trạng thái",
			cell: ({ row: { original } }) => (
				<CaseStatusBadge kind={kind} doc={original} />
			),
		}),
		col.display({
			id: "created_by",
			header: "Người lập",
			cell: ({ row: { original } }) => userName(original.created_by),
		}),
	]);

export function CaseListPage({
	kind,
	search,
	navigate,
}: {
	kind: CaseKind;
	search: CaseSearch;
	navigate: Parameters<typeof listSearchSetters<CaseSearch>>[0];
}) {
	const list = useQuery(caseListQueryOptions(kind, search));
	const canWrite = usePermission(kind.write);
	const columns = useMemo(() => kindColumns(kind), [kind]);
	const { setSearch, setFilter } = listSearchSetters<CaseSearch>(navigate);
	const versioned = kind.filters.some((f) => f.name === "current");
	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title={kind.title}
				description={kind.description}
				actions={
					canWrite && (
						<Link to={kind.newTo} className={buttonVariants()}>
							<PlusIcon />
							{kind.createLabel}
						</Link>
					)
				}
			/>
			<Tabs
				value={search.status ?? "all"}
				onValueChange={(next) =>
					setFilter({
						status: next === "all" ? undefined : (next as CaseSearch["status"]),
						current: next === "APPROVED" && versioned ? "true" : undefined,
					})
				}
			>
				<TabsList className={SCROLL_TABS_LIST}>
					<TabsTrigger value="all">Tất cả</TabsTrigger>
					{CASE_STATUSES.map((s) => (
						<TabsTrigger key={s} value={s}>
							{kind.statusMap[s].label}
						</TabsTrigger>
					))}
				</TabsList>
			</Tabs>
			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-80"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder={kind.searchHint}
				/>
				{kind.filters.map((f) => (
					<FilterSelect
						key={f.name}
						value={search[f.name]}
						onChange={(value) => setFilter({ [f.name]: value })}
						options={f.options}
						allLabel={f.allLabel}
					/>
				))}
			</div>
			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(r) => r.id}
				isLoading={list.isPending}
				isFetching={list.isFetching}
				error={list.error}
				onRetry={() => list.refetch()}
				pagination={list.data?.pagination}
				onPageChange={(page) => setSearch({ page })}
				onPageSizeChange={(page_size) =>
					setSearch({ page_size, page: undefined })
				}
				rowLink={(r) => kind.detail(r.id)}
				emptyMessage={`Không có ${kind.noun} nào khớp bộ lọc`}
			/>
		</div>
	);
}
