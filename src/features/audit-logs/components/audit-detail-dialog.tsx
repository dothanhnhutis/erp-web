import { useQuery } from "@tanstack/react-query";
import type { AuditLog } from "#/api/audit-log-api";
import { InfoList } from "#/components/common/info-list";
import { LoadError } from "#/components/common/load-error";
import { StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog";
import { Skeleton } from "#/components/ui/skeleton";
import { auditActionMap, fieldLabel } from "../constants";
import {
	type FieldChange,
	fieldChanges,
	formatAuditValue,
	formatMoment,
} from "../diff";
import { auditLogDetailQueryOptions } from "../queries";
import { ActorText } from "./actor-text";

export function AuditDetailDialog({
	entry,
	open,
	onOpenChange,
	onShowTransaction,
	onShowRecord,
}: {
	entry: AuditLog;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onShowTransaction: (entry: AuditLog) => void;
	onShowRecord: (entry: AuditLog) => void;
}) {
	const detail = useQuery(
		auditLogDetailQueryOptions(entry.id, entry.changed_at),
	);
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-3xl">
				<DialogHeader>
					<DialogTitle className="flex flex-wrap items-center gap-2">
						<StatusBadge status={entry.action} map={auditActionMap} />
						{entry.table_label}
					</DialogTitle>
					<DialogDescription className="break-words">
						{entry.record_label ?? entry.record_id}
					</DialogDescription>
				</DialogHeader>
				<div className="-mx-1 max-h-[65vh] space-y-4 overflow-y-auto px-1 py-1">
					<InfoList
						className="lg:grid-cols-2"
						items={[
							{ label: "Người thực hiện", value: <ActorText entry={entry} /> },
							{
								label: "Thời điểm",
								value: formatMoment(entry.changed_at),
							},
							{ label: "Mã bản ghi", value: entry.record_id },
							{ label: "Giao dịch", value: entry.transaction_id },
						]}
					/>
					{detail.isPending ? (
						<Skeleton className="h-40 w-full rounded-2xl" />
					) : !detail.data ? (
						<LoadError
							error={detail.error}
							fallback="Không tải được chi tiết thay đổi"
							onRetry={() => detail.refetch()}
						/>
					) : (
						<ChangeList changes={fieldChanges(detail.data)} entry={entry} />
					)}
				</div>
				<DialogFooter>
					<Button variant="outline" onClick={() => onShowRecord(entry)}>
						Lịch sử bản ghi này
					</Button>
					{entry.transaction_id && (
						<Button variant="outline" onClick={() => onShowTransaction(entry)}>
							Thay đổi cùng giao dịch
						</Button>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

function ChangeList({
	changes,
	entry,
}: {
	changes: FieldChange[];
	entry: AuditLog;
}) {
	if (changes.length === 0)
		return (
			<p className="text-sm text-muted-foreground">
				Không có trường nào có giá trị.
			</p>
		);
	const showBefore = entry.action !== "INSERT";
	const showAfter = entry.action !== "DELETE";
	return (
		<ul className="divide-y rounded-2xl border text-sm">
			{changes.map(({ field, before, after }) => {
				const label = fieldLabel(field);
				return (
					<li
						key={field}
						className="grid gap-x-4 gap-y-1 px-3 py-2 sm:grid-cols-[12rem_minmax(0,1fr)]"
					>
						<div className="min-w-0">
							{label && <div>{label}</div>}
							<div
								className={
									label
										? "font-mono text-xs break-words text-muted-foreground"
										: "font-mono text-xs leading-5 break-words"
								}
							>
								{field}
							</div>
						</div>
						<div
							className={
								showBefore && showAfter
									? "grid min-w-0 gap-2 sm:grid-cols-2"
									: "min-w-0"
							}
						>
							{showBefore && (
								<Value title="Cũ" value={before} removed={showAfter} />
							)}
							{showAfter && <Value title="Mới" value={after} />}
						</div>
					</li>
				);
			})}
		</ul>
	);
}

function Value({
	title,
	value,
	removed,
}: {
	title: string;
	value: unknown;
	removed?: boolean;
}) {
	return (
		<div className="min-w-0">
			<div className="text-xs text-muted-foreground">{title}</div>
			<div
				className={`break-words whitespace-pre-wrap ${removed ? "text-muted-foreground" : ""}`}
			>
				{formatAuditValue(value)}
			</div>
		</div>
	);
}
