import { useQuery } from "@tanstack/react-query";
import { CheckIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import type {
	BatchRecordDetail,
	BatchStep,
	Signature,
} from "#/api/quality-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { usePermission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatDateTime, userName } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import {
	criterionLimit,
	STEP_SECTIONS,
	stepResultText,
	stepSectionLabels,
	testResultMap,
} from "../constants";
import { useBatchRecordMutations } from "../hooks";
import { NewStepDialog, RecordStepDialog } from "./batch-step-dialogs";

const signed = (label: string, s: Signature) =>
	`${label} ${userName(s.by)}, ${formatDateTime(s.at)}`;

const timeRange = (s: BatchStep) =>
	[
		s.started_at && `Từ ${formatDateTime(s.started_at)}`,
		s.ended_at && `đến ${formatDateTime(s.ended_at)}`,
	]
		.filter(Boolean)
		.join(" ");

export function BatchStepsCard({ record }: { record: BatchRecordDetail }) {
	const draft = record.status === "DRAFT";
	const canWrite = usePermission("PRODUCTION_ORDER_UPDATE") && draft;
	const isQc = usePermission("LOT_QC");
	const canCheck = canWrite || (isQc && draft);
	const recording = useDialogState<BatchStep>();
	const adding = useDialogState<never>();
	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
				<div className="space-y-1.5">
					<CardTitle>
						Các bước ({record.steps_checked}/{record.steps_total} đã kiểm)
					</CardTitle>
					<CardDescription>
						Người làm ghi ngay khi làm xong. Người khác kiểm lại từng bước.
					</CardDescription>
				</div>
				{canWrite && (
					<Button variant="outline" onClick={adding.openCreate}>
						<PlusIcon />
						Thêm bước
					</Button>
				)}
			</CardHeader>
			<CardContent className="space-y-6">
				{STEP_SECTIONS.map((section) => {
					const rows = record.steps.filter((s) => s.section === section);
					if (rows.length === 0) return null;
					return (
						<section key={section} className="space-y-3">
							<h3 className="text-sm font-medium">
								{stepSectionLabels[section]}
							</h3>
							{rows.map((step) => (
								<StepRow
									key={step.id}
									recordId={record.id}
									step={step}
									canWrite={canWrite}
									canCheck={canCheck}
									onRecord={() => recording.openEdit(step)}
								/>
							))}
						</section>
					);
				})}
			</CardContent>
			{recording.target && (
				<RecordStepDialog
					key={recording.key}
					recordId={record.id}
					step={recording.target}
					open={recording.open}
					onOpenChange={recording.onOpenChange}
				/>
			)}
			<NewStepDialog
				key={`new:${adding.key}`}
				recordId={record.id}
				open={adding.open}
				onOpenChange={adding.onOpenChange}
			/>
		</Card>
	);
}

function StepRow({
	recordId,
	step,
	canWrite,
	canCheck,
	onRecord,
}: {
	recordId: string;
	step: BatchStep;
	canWrite: boolean;
	canCheck: boolean;
	onRecord: () => void;
}) {
	const { data: me } = useQuery(authQueryOptions);
	const { checkStep, removeStep } = useBatchRecordMutations(recordId);
	const [dialog, setDialog] = useState<"check" | "remove" | null>(null);
	const { done, checked } = step;
	const mine = !!done && done.by.id === me?.id;
	const times = timeRange(step);
	const openChange = (name: typeof dialog) => (open: boolean) =>
		setDialog(open ? name : null);

	return (
		<div className="space-y-2 rounded-2xl border p-3 text-sm">
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div className="min-w-0 flex-1">
					<div className="font-medium">
						{step.line_no}. {step.name}
					</div>
					<div>Yêu cầu: {criterionLimit(step)}</div>
					{step.method && (
						<div className="text-xs text-muted-foreground">{step.method}</div>
					)}
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{step.passed !== null && (
						<StatusBadge
							status={step.passed ? "PASS" : "FAIL"}
							map={testResultMap}
						/>
					)}
					{canCheck && done && !checked && (
						<Button
							size="sm"
							disabled={mine}
							title={mine ? "Người kiểm phải khác người làm" : undefined}
							aria-label={`Kiểm bước ${step.line_no}`}
							onClick={() => setDialog("check")}
						>
							<CheckIcon />
							Kiểm
						</Button>
					)}
					{canWrite && (
						<Button
							size="sm"
							variant={done ? "ghost" : "outline"}
							aria-label={`${done ? "Sửa" : "Ghi"} bước ${step.line_no}`}
							onClick={onRecord}
						>
							<PencilIcon />
							{done ? "Sửa" : "Ghi"}
						</Button>
					)}
					{canWrite && !done && !step.from_bom && (
						<Button
							size="icon-sm"
							variant="ghost"
							aria-label={`Xoá bước ${step.line_no}`}
							onClick={() => setDialog("remove")}
						>
							<Trash2Icon />
						</Button>
					)}
				</div>
			</div>
			{done ? (
				<div className="space-y-1 rounded-xl bg-muted/50 px-3 py-2">
					{stepResultText(step) && (
						<div>
							Kết quả: <b>{stepResultText(step)}</b>
						</div>
					)}
					{step.equipment && <div>Thiết bị: {step.equipment}</div>}
					{times && <div>{times}</div>}
					<div className="text-xs text-muted-foreground">
						{signed("Người làm:", done)}
						{" · "}
						{checked ? signed("Người kiểm:", checked) : "Chưa có người kiểm"}
					</div>
					{step.correction_reason && (
						<div className="text-xs text-amber-800 dark:text-amber-300">
							Đã sửa, lý do: {step.correction_reason}
						</div>
					)}
				</div>
			) : (
				<div className="text-xs text-muted-foreground">Chưa ghi</div>
			)}
			<ConfirmDialog
				open={dialog === "check"}
				onOpenChange={openChange("check")}
				title={`Xác nhận đã kiểm bước ${step.line_no}?`}
				description={`${step.name}: ${stepResultText(step) || criterionLimit(step)} — ${step.passed ? "đạt" : "không đạt"}. Tên bạn được ghi là người kiểm.`}
				confirmLabel="Đã kiểm"
				onConfirm={() =>
					runAction(
						() =>
							checkStep.mutateAsync({
								stepId: step.id,
								doneAt: done?.at ?? "",
							}),
						"Đã ghi người kiểm",
					)
				}
			/>
			<ConfirmDialog
				open={dialog === "remove"}
				onOpenChange={openChange("remove")}
				title={`Xoá bước ${step.line_no}?`}
				description={`${step.name}: bước thêm ngoài công thức và chưa ghi.`}
				confirmLabel="Xoá bước"
				destructive
				onConfirm={() =>
					runAction(() => removeStep.mutateAsync(step.id), "Đã xoá bước")
				}
			/>
		</div>
	);
}
