import { useMemo } from "react";
import type { BomDetail, BomLine, BomPhase } from "#/api/bom-api";
import {
	AuditTimelineCard,
	auditEvent,
	documentEvents,
	lastRejectReason,
} from "#/components/common/audit-timeline";
import { InfoItem } from "#/components/common/info-item";
import { RichTextView } from "#/components/common/rich-text/rich-text-view";
import { Badge } from "#/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableRow,
} from "#/components/ui/table";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { formatDate, formatNumber } from "#/lib/format";
import { productionTypeLabels, rateToPercent } from "../constants";
import {
	BomTableCells,
	BomTableHeader,
	createBomColumns,
	phaseGroup,
	useBomTable,
} from "./bom-table";

type ViewLine = BomLine & { no: number };

const col = createBomColumns<BomPhase, ViewLine>();

const columns = [
	col.display({
		id: "no",
		header: "#",
		meta: {
			headerClassName: "w-8 @lg:w-10",
			className: "text-muted-foreground tabular-nums",
		},
		cell: ({ row }) => row.original.line?.no,
	}),
	col.display({
		id: "component",
		header: "Hàng thành phần",
		meta: {
			headerClassName: "whitespace-normal @lg:w-52 @2xl:w-60 @[50rem]:w-72",
			className: "whitespace-normal [&>div]:min-w-0!",
		},
		cell: ({ row }) => {
			const { line } = row.original;
			return (
				line && (
					<>
						<ItemCell item={line.component} oneLine />
						{line.notes && (
							<div className="line-clamp-2 text-xs text-muted-foreground @lg:hidden">
								{line.notes}
							</div>
						)}
						{!line.is_stock_tracked && (
							<Badge variant="secondary" className="mt-1">
								Không quản lý tồn
							</Badge>
						)}
					</>
				)
			);
		},
	}),
	col.display({
		id: "qty",
		header: "Định mức",
		meta: {
			headerClassName: "w-24 text-right @lg:w-28 @3xl:w-36",
			className: "text-right wrap-break-word whitespace-normal tabular-nums",
		},
		cell: ({ row }) => {
			const { line } = row.original;
			return (
				line && (
					<>
						{formatNumber(line.qty)} {line.uom_code}
						{line.uom_code !== line.component.base_uom_code && (
							<div className="text-xs text-muted-foreground">
								= {formatNumber(line.qty_base)} {line.component.base_uom_code}
							</div>
						)}
					</>
				)
			);
		},
	}),
	col.display({
		id: "scrap",
		header: "Hao hụt",
		meta: {
			headerClassName: "w-17 text-right @lg:w-18 @3xl:w-24",
			className: "text-right tabular-nums",
		},
		cell: ({ row }) => {
			const pct = rateToPercent(row.original.line?.scrap_rate ?? "0");
			return pct ? `${pct}%` : "—";
		},
	}),
	col.display({
		id: "notes",
		header: "Ghi chú",
		meta: {
			headerClassName: "hidden pl-6 @lg:table-cell",
			className:
				"hidden pl-6 text-xs wrap-break-word whitespace-pre-line text-muted-foreground @lg:table-cell",
		},
		cell: ({ row }) => row.original.line?.notes,
	}),
];

function viewGroups(bom: BomDetail) {
	const phases = bom.production_type === "PACKAGING" ? [null] : bom.phases;
	let no = 0;
	return phases.map((phase) =>
		phaseGroup<BomPhase, ViewLine>(
			phase?.id ?? "all",
			phase,
			bom.lines
				.filter((l) => !phase || l.phase_code === phase.code)
				.map((l) => ({ ...l, no: ++no })),
		),
	);
}

function LinesTable({ bom }: { bom: BomDetail }) {
	const data = useMemo(() => viewGroups(bom), [bom]);
	const table = useBomTable(columns, data);
	return (
		<div className="@container overflow-hidden rounded-2xl border">
			<Table className="table-fixed">
				<BomTableHeader table={table} />
				{table.getCoreRowModel().rows.map((group) => (
					<TableBody key={group.id} className="border-b last:border-b-0">
						{group.original.phase && (
							<TableRow className="bg-muted/50">
								<TableHead
									scope="rowgroup"
									colSpan={columns.length - 1}
									className="h-9 font-mono"
								>
									Pha {group.original.phase.code}
								</TableHead>
								<TableCell className="hidden @lg:table-cell" />
							</TableRow>
						)}
						{group.subRows.map((row) => (
							<TableRow key={row.id}>
								<BomTableCells table={table} row={row} />
							</TableRow>
						))}
					</TableBody>
				))}
			</Table>
		</div>
	);
}

export function BomView({ bom }: { bom: BomDetail }) {
	return (
		<div className="space-y-6">
			<Card>
				<CardHeader>
					<CardTitle>Thông tin công thức</CardTitle>
				</CardHeader>
				<CardContent>
					<dl className="grid gap-4 sm:grid-cols-3">
						<InfoItem label="Loại sản xuất">
							{productionTypeLabels[bom.production_type]}
						</InfoItem>
						<InfoItem label="Lượng quy chiếu">
							{formatNumber(bom.output_qty)} {bom.uom_code}
							{bom.uom_code !== bom.item.base_uom_code && (
								<span className="text-muted-foreground">
									{" "}
									(= {formatNumber(bom.output_qty_base)}{" "}
									{bom.item.base_uom_code})
								</span>
							)}
						</InfoItem>
						<InfoItem label="Hiệu suất">
							{rateToPercent(bom.yield_rate) || "0"}%
						</InfoItem>
						<InfoItem label="Hiệu lực">
							Từ {formatDate(bom.effective_from)}
							{bom.effective_to
								? ` đến trước ${formatDate(bom.effective_to)}`
								: " (không hạn)"}
						</InfoItem>
						{bom.notes && (
							<InfoItem label="Ghi chú" className="sm:col-span-2">
								<span className="whitespace-pre-line">{bom.notes}</span>
							</InfoItem>
						)}
					</dl>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Thành phần ({bom.lines.length} dòng)</CardTitle>
					<CardDescription>
						Định mức cho lượng quy chiếu {formatNumber(bom.output_qty)}{" "}
						{bom.uom_code}.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<LinesTable bom={bom} />
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Mô tả quy trình sản xuất</CardTitle>
				</CardHeader>
				<CardContent>
					<RichTextView
						value={bom.process_doc}
						empty="Chưa có mô tả quy trình."
					/>
				</CardContent>
			</Card>
		</div>
	);
}

export function BomAuditCard({ bom }: { bom: BomDetail }) {
	const rejectReason =
		bom.status === "DRAFT"
			? (lastRejectReason(bom.events) ?? bom.review_notes)
			: null;
	return (
		<AuditTimelineCard
			updatedAt={bom.updated_at}
			events={[
				auditEvent("Lập công thức", bom.created_by, bom.created_at),
				...documentEvents(bom.events, {
					SUBMIT: "Gửi duyệt",
					REJECT: "Trả lại",
					APPROVE: "Duyệt",
					OBSOLETE: "Ngưng dùng",
				}),
			]}
		>
			{rejectReason && (
				<div className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
					<div className="font-medium">Lý do trả lại gần nhất</div>
					<div className="whitespace-pre-line">{rejectReason}</div>
				</div>
			)}
		</AuditTimelineCard>
	);
}
