import { useForm, useStore } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import * as z from "zod";
import type { BatchRecordDetail } from "#/api/quality-api";
import { TextareaFormField } from "#/components/common/form-fields";
import { InfoCard, InfoList } from "#/components/common/info-list";
import { OutdatedNotice } from "#/components/common/outdated-notice";
import { StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Spinner } from "#/components/ui/spinner";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { orderStatusMap } from "#/features/production-orders/constants";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { applyServerErrors } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import { optionalTextSchema } from "#/lib/master-data";
import { batchYield } from "../constants";
import { useBatchRecordMutations } from "../hooks";
import { useDirtyGuard } from "./use-doc-form";

export function BatchOrderCard({ record: r }: { record: BatchRecordDetail }) {
	const canViewBom = usePermission("BOM_VIEW");
	const canViewLot = usePermission("STOCK_VIEW");
	const uom = r.item.base_uom_code;
	const percent = batchYield(r.order);
	return (
		<InfoCard
			title="Lệnh sản xuất"
			items={[
				{
					label: "Lệnh",
					value: (
						<span className="flex flex-wrap items-center gap-2">
							<Link
								to="/production-orders/$orderId"
								params={{ orderId: r.order.id }}
								className="font-mono hover:underline"
							>
								{r.order.order_number}
							</Link>
							<StatusBadge status={r.order.status} map={orderStatusMap} />
						</span>
					),
				},
				{
					label: "Công thức",
					value: canViewBom ? (
						<Link
							to="/boms/$bomId"
							params={{ bomId: r.order.bom_id }}
							className="hover:underline"
						>
							v{r.order.bom_version}
						</Link>
					) : (
						`v${r.order.bom_version}`
					),
				},
				{
					label: "Lô ra",
					value:
						r.lots.length === 0 ? (
							<span className="font-mono">{r.order.batch_no}</span>
						) : (
							<span className="flex flex-wrap gap-2 font-mono">
								{r.lots.map((l) =>
									canViewLot ? (
										<Link
											key={l.id}
											to="/lots/$lotId"
											params={{ lotId: l.id }}
											className="hover:underline"
										>
											{l.lot_code}
										</Link>
									) : (
										<span key={l.id}>{l.lot_code}</span>
									),
								)}
							</span>
						),
				},
				{
					label: "Lượng theo lệnh",
					value: `${formatNumber(r.order.planned_qty_base)} ${uom}`,
				},
				{
					label: "Lượng thực nhập",
					value:
						r.order.produced_qty_base !== null &&
						`${formatNumber(r.order.produced_qty_base)} ${uom}`,
				},
				{ label: "Hiệu suất", value: percent && `${percent}%` },
			]}
		/>
	);
}

export function BatchMaterialsCard({ record }: { record: BatchRecordDetail }) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Vật tư đã dùng theo lô</CardTitle>
				<CardDescription>
					Lấy từ phiếu xuất kho cho lệnh, đã trừ phần trả lại.
				</CardDescription>
			</CardHeader>
			<CardContent>
				{record.materials.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Lệnh chưa xuất vật tư nào.
					</p>
				) : (
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Hàng</TableHead>
								<TableHead>Lô</TableHead>
								<TableHead>Lô nhà cung cấp</TableHead>
								<TableHead className="text-right">Lượng</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{record.materials.map((m) => (
								<TableRow key={m.lot_id}>
									<TableCell className="whitespace-normal">
										<ItemCell item={m.item} />
									</TableCell>
									<TableCell className="font-mono">{m.lot_code}</TableCell>
									<TableCell className="font-mono">
										{m.vendor_lot_code ?? "—"}
									</TableCell>
									<TableCell className="text-right whitespace-nowrap tabular-nums">
										{formatNumber(m.qty_base)} {m.item.base_uom_code}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				)}
			</CardContent>
		</Card>
	);
}

const notesSchema = z.object({
	yield_notes: optionalTextSchema(1000, "Giải thích hiệu suất"),
	notes: optionalTextSchema(2000, "Ghi chú"),
});

const toNotes = (r: BatchRecordDetail) => ({
	yield_notes: r.yield_notes ?? "",
	notes: r.notes ?? "",
});

export function BatchNotesCard({
	record,
	editable,
	onDirtyChange,
}: {
	record: BatchRecordDetail;
	editable: boolean;
	onDirtyChange: (dirty: boolean) => void;
}) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Hiệu suất và ghi chú</CardTitle>
			</CardHeader>
			<CardContent>
				{editable ? (
					<NotesForm record={record} onDirtyChange={onDirtyChange} />
				) : (
					<InfoList
						items={[
							{
								label: "Giải thích hiệu suất",
								value: record.yield_notes,
								wide: true,
							},
							{ label: "Ghi chú", value: record.notes, wide: true },
						]}
					/>
				)}
			</CardContent>
		</Card>
	);
}

function NotesForm({
	record,
	onDirtyChange,
}: {
	record: BatchRecordDetail;
	onDirtyChange: (dirty: boolean) => void;
}) {
	const { update } = useBatchRecordMutations(record.id);
	const [base, setBase] = useState(() => ({
		revision: record.revision,
		values: toNotes(record),
	}));
	const rebase = (next: BatchRecordDetail) => {
		const values = toNotes(next);
		setBase({ revision: next.revision, values });
		return values;
	};
	const form = useForm({
		defaultValues: base.values,
		validators: { onSubmit: notesSchema },
		onSubmit: async ({ value, formApi }) => {
			try {
				const { data } = await update.mutateAsync({
					revision: base.revision,
					input: {
						notes: value.notes.trim() || null,
						yield_notes: value.yield_notes.trim() || null,
					},
				});
				formApi.reset(rebase(data));
				toast.add({ type: "success", title: "Đã lưu ghi chú" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const isDirty = useDirtyGuard(form, onDirtyChange);
	const isSubmitting = useStore(form.store, (s) => s.isSubmitting);
	return (
		<form
			className="space-y-4"
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				form.handleSubmit();
			}}
		>
			{!isSubmitting && record.revision > base.revision && (
				<OutdatedNotice
					updatedAt={record.updated_at}
					onLoadLatest={() => form.reset(rebase(record))}
				/>
			)}
			<form.Field name="yield_notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Giải thích hiệu suất"
						rows={2}
						maxLength={1000}
						placeholder="Vd: hao hụt 2% do bám thành nồi, đường ống"
					/>
				)}
			</form.Field>
			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Ghi chú"
						rows={2}
						maxLength={2000}
					/>
				)}
			</form.Field>
			<div className="flex justify-end">
				<Button type="submit" disabled={isSubmitting || !isDirty}>
					{isSubmitting && <Spinner />}
					Lưu ghi chú
				</Button>
			</div>
		</form>
	);
}
