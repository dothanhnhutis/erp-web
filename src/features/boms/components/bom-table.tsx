import {
	type ColumnDef,
	createColumnHelper,
	metaHelper,
	tableFeatures,
	useTable,
} from "@tanstack/react-table";
import type { DataTableColumnMeta } from "#/components/common/data-table";
import {
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";

const features = tableFeatures({
	columnMeta: metaHelper<DataTableColumnMeta>(),
});

export type BomRow<P, L> = {
	id: string;
	phase: P | null;
	line: L | null;
	rows?: BomRow<P, L>[];
};

export type BomColumnDef<P, L> = ColumnDef<
	typeof features,
	BomRow<P, L>,
	unknown
>;

export const createBomColumns = <P, L>() =>
	createColumnHelper<typeof features, BomRow<P, L>>();

export const phaseGroup = <P, L extends { id: string }>(
	id: string,
	phase: P | null,
	lines: L[],
): BomRow<P, L> => ({
	id,
	phase,
	line: null,
	rows: lines.map((line) => ({ id: line.id, phase, line })),
});

export function useBomTable<P, L>(
	columns: BomColumnDef<P, L>[],
	data: BomRow<P, L>[],
) {
	return useTable({
		features,
		columns,
		data,
		getRowId: (row) => row.id,
		getSubRows: (row) => row.rows,
	});
}

export type BomTable<P, L> = ReturnType<typeof useBomTable<P, L>>;
export type BomTableRow<P, L> = ReturnType<
	BomTable<P, L>["getCoreRowModel"]
>["rows"][number];

export function BomTableHeader<P, L>({
	table,
	className,
}: {
	table: BomTable<P, L>;
	className?: string;
}) {
	return (
		<TableHeader className={className}>
			{table.getHeaderGroups().map((group) => (
				<TableRow key={group.id}>
					{group.headers.map((header) => (
						<TableHead
							key={header.id}
							className={header.column.columnDef.meta?.headerClassName}
						>
							<table.FlexRender header={header} />
						</TableHead>
					))}
				</TableRow>
			))}
		</TableHeader>
	);
}

export function BomTableCells<P, L>({
	table,
	row,
}: {
	table: BomTable<P, L>;
	row: BomTableRow<P, L>;
}) {
	return row.getAllCells().map((cell) => (
		<TableCell key={cell.id} className={cell.column.columnDef.meta?.className}>
			<table.FlexRender cell={cell} />
		</TableCell>
	));
}
