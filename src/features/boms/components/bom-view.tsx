import type { BomDetail, BomLine } from "#/api/bom-api";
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
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { formatDate, formatNumber } from "#/lib/format";
import { productionTypeLabels, rateToPercent } from "../constants";

function LinesTable({ lines }: { lines: BomLine[] }) {
	return (
		<div className="@container overflow-hidden rounded-2xl border">
			<Table className="table-fixed">
				<TableHeader>
					<TableRow>
						<TableHead className="w-8 @xl:w-12">#</TableHead>
						<TableHead className="whitespace-normal">Hàng thành phần</TableHead>
						<TableHead className="w-24 text-right @xl:w-40">Định mức</TableHead>
						<TableHead className="w-17 text-right @xl:w-28">Hao hụt</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{lines.map((l, i) => (
						<TableRow key={l.id}>
							<TableCell className="text-muted-foreground tabular-nums">
								{i + 1}
							</TableCell>
							<TableCell className="whitespace-normal [&>div]:min-w-0!">
								<ItemCell item={l.component} notes={l.notes} />
								{!l.is_stock_tracked && (
									<Badge variant="secondary" className="mt-1">
										Không quản lý tồn
									</Badge>
								)}
							</TableCell>
							<TableCell className="text-right wrap-break-word whitespace-normal tabular-nums">
								{formatNumber(l.qty)} {l.uom_code}
								{l.uom_code !== l.component.base_uom_code && (
									<div className="text-xs text-muted-foreground">
										= {formatNumber(l.qty_base)} {l.component.base_uom_code}
									</div>
								)}
							</TableCell>
							<TableCell className="text-right tabular-nums">
								{rateToPercent(l.scrap_rate)
									? `${rateToPercent(l.scrap_rate)}%`
									: "—"}
							</TableCell>
						</TableRow>
					))}
				</TableBody>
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
				<CardContent className="space-y-6">
					{bom.production_type === "PACKAGING" ? (
						<LinesTable lines={bom.lines} />
					) : (
						bom.phases.map((phase) => (
							<section key={phase.id} className="space-y-3">
								<div className="font-medium">
									<span className="font-mono">Pha {phase.code}</span>
								</div>
								<LinesTable
									lines={bom.lines.filter((l) => l.phase_code === phase.code)}
								/>
							</section>
						))
					)}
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
