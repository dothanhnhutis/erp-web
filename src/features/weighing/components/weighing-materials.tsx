import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CheckCircle2Icon, Undo2Icon } from "lucide-react";
import type {
	Weighing,
	WeighingLine,
	WeighingMaterial,
} from "#/api/production-order-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { StatusBadge } from "#/components/common/status-badge";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardAction,
	CardContent,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { authQueryOptions } from "#/features/auth/queries";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { stockDocStatusMap } from "#/features/stock-docs/constants";
import { useDialogState } from "#/hooks/use-dialog-state";
import { dec } from "#/lib/decimal";
import { formatDateTime, formatNumber, userName } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import { cn } from "#/lib/utils";
import { useWeighingMutations } from "../hooks";
import {
	groupPhases,
	isEnough,
	needOf,
	smallInGrams,
	weighedLinesOf,
} from "../progress";

export function BaseQty({ qty, uom }: { qty: string; uom: string }) {
	const grams = smallInGrams(qty, uom);
	return (
		<span className="whitespace-nowrap tabular-nums">
			{grams ? `${formatNumber(grams)} G` : `${formatNumber(qty)} ${uom}`}
		</span>
	);
}

export function WeighingMaterials({
	weighing,
	canUndo = false,
}: {
	weighing: Weighing;
	canUndo?: boolean;
}) {
	const { data: me } = useQuery(authQueryOptions);
	const { undo } = useWeighingMutations(weighing.order.id);
	const undoDialog = useDialogState<WeighingLine>();
	const cancelled = weighing.order.status === "CANCELLED";
	const mine = (line: WeighingLine) =>
		canUndo &&
		line.issue_status === "DRAFT" &&
		!line.verified_by &&
		line.weighed_by?.id === me?.id;

	return (
		<div className="space-y-4">
			{groupPhases(weighing.materials).map((phase) => (
				<Card key={phase.code ?? ""} size="sm">
					<CardHeader>
						<CardTitle>
							{phase.code ? `Pha ${phase.code}` : "Nguyên liệu"}
						</CardTitle>
						{phase.total > 0 && !cancelled && (
							<CardAction>
								<Badge
									variant={phase.done === phase.total ? "default" : "secondary"}
								>
									{phase.done}/{phase.total}
								</Badge>
							</CardAction>
						)}
					</CardHeader>
					<CardContent>
						<ul className="divide-y">
							{phase.materials.map((m) => (
								<MaterialRow
									key={m.id}
									material={m}
									lines={weighedLinesOf(weighing.lines, m.id)}
									cancelled={cancelled}
									mine={mine}
									onUndo={undoDialog.openEdit}
								/>
							))}
						</ul>
					</CardContent>
				</Card>
			))}
			{undoDialog.target && (
				<ConfirmDialog
					key={undoDialog.key}
					open={undoDialog.open}
					onOpenChange={undoDialog.onOpenChange}
					title="Bỏ lần cân này?"
					description={`${undoDialog.target.item.name} · lô ${undoDialog.target.lot.lot_code} · ${formatNumber(undoDialog.target.qty)} ${undoDialog.target.uom_code}. Bỏ rồi thì quét lại nhãn để cân lại.`}
					confirmLabel="Bỏ lần cân"
					destructive
					onConfirm={() => {
						const id = undoDialog.target?.id;
						return id
							? runAction(() => undo.mutateAsync(id), "Đã bỏ lần cân")
							: undefined;
					}}
				/>
			)}
		</div>
	);
}

function MaterialRow({
	material: m,
	lines,
	cancelled,
	mine,
	onUndo,
}: {
	material: WeighingMaterial;
	lines: WeighingLine[];
	cancelled: boolean;
	mine: (line: WeighingLine) => boolean;
	onUndo: (line: WeighingLine) => void;
}) {
	const uom = m.item.base_uom_code;
	const enough = isEnough(m);
	const over = dec.sub(m.taken_qty_base, m.required_qty_base);
	return (
		<li className="space-y-2 py-3 first:pt-0 last:pb-0">
			<div className="flex items-start justify-between gap-3">
				<ItemCell item={m.item} />
				<div className="shrink-0 text-right text-sm">
					{cancelled ? null : !m.is_stock_tracked ? (
						<>
							<BaseQty qty={m.required_qty_base} uom={uom} />
							<div className="text-xs text-muted-foreground">
								Không cần quét cân
							</div>
						</>
					) : enough ? (
						<>
							<span className="flex items-center justify-end gap-1 font-medium text-emerald-700 dark:text-emerald-400">
								<CheckCircle2Icon className="size-4" />
								Đủ
							</span>
							{dec.sign(over) > 0 && (
								<div className="text-xs text-amber-700 dark:text-amber-400">
									dư <BaseQty qty={over} uom={uom} />
								</div>
							)}
						</>
					) : (
						<span className="font-medium text-amber-700 dark:text-amber-400">
							Còn <BaseQty qty={needOf(m)} uom={uom} />
						</span>
					)}
				</div>
			</div>
			{m.is_stock_tracked && (
				<div className="text-xs text-muted-foreground">
					Định mức <BaseQty qty={m.required_qty_base} uom={uom} />
					{!cancelled && (
						<>
							{" "}
							· đã cân <BaseQty qty={m.taken_qty_base} uom={uom} />
						</>
					)}
				</div>
			)}
			{lines.length > 0 && (
				<ul className="space-y-1.5">
					{lines.map((line) => (
						<LineRow
							key={line.id}
							line={line}
							onUndo={mine(line) ? () => onUndo(line) : undefined}
						/>
					))}
				</ul>
			)}
		</li>
	);
}

function LineRow({
	line,
	onUndo,
}: {
	line: WeighingLine;
	onUndo?: () => void;
}) {
	const cancelled = line.issue_status === "CANCELLED";
	return (
		<li className="flex items-start justify-between gap-2 rounded-xl bg-muted/50 px-3 py-2 text-sm">
			<div className={cn("min-w-0", cancelled && "opacity-60")}>
				<div>
					<b
						className={cn("tabular-nums", cancelled && "line-through")}
					>{`${formatNumber(line.qty)} ${line.uom_code}`}</b>{" "}
					· <span className="font-mono text-xs">{line.lot.lot_code}</span>
				</div>
				<div className="text-xs text-muted-foreground">
					{userName(line.weighed_by)} · {formatDateTime(line.weighed_at)}
				</div>
				{line.substitute && (
					<div className="text-xs text-muted-foreground">
						Thay thế bằng {line.item.name}
					</div>
				)}
			</div>
			<div className="flex shrink-0 flex-col items-end gap-1">
				<Link
					to="/stock-issues/$issueId"
					params={{ issueId: line.issue_id }}
					className="font-mono text-xs hover:underline"
				>
					{line.issue_number}
				</Link>
				{onUndo ? (
					<Button variant="ghost" size="xs" onClick={onUndo}>
						<Undo2Icon />
						Bỏ
					</Button>
				) : (
					<StatusBadge status={line.issue_status} map={stockDocStatusMap} />
				)}
			</div>
		</li>
	);
}
