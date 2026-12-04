import { useForm } from "@tanstack/react-form";
import { useQueries } from "@tanstack/react-query";
import { PlusIcon, Trash2Icon } from "lucide-react";
import * as z from "zod";
import type { ProductionOrderDetail } from "#/api/production-order-api";
import type { ItemRef, LotSummary, StockBin } from "#/api/stock-types";
import { FormDialog } from "#/components/common/form-dialog";
import {
	CellField,
	CellInput,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { FieldError } from "#/components/ui/field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { toast } from "#/components/ui/toast";
import { UnitSelect } from "#/features/items/components/unit-select";
import { transferBinTypesForLotStatus } from "#/features/stock-docs/constants";
import { issueDetailQueryOptions } from "#/features/stock-issues/queries";
import {
	BinCombobox,
	type BinOption,
} from "#/features/warehouse/components/warehouse-comboboxes";
import { dec } from "#/lib/decimal";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import { formatNumber, fromDateTimeLocal } from "#/lib/format";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";
import { ORDER_QTY_LIMIT } from "../constants";
import { useOrderMutations } from "../hooks";

/** Một (dòng định mức, lô) đã xuất cho lệnh: phần còn trả được */
type Source = {
	key: string;
	material_id: string | null;
	item: ItemRef;
	lot: LotSummary;
	/** Vị trí đã xuất (gợi ý vị trí nhận) */
	bin: StockBin;
	/** Đã xuất − đã trả (đơn vị chính) */
	/** Đã xuất − đã trả (đơn vị cơ sở) */
	remaining: string;
};

type Row = {
	key: string;
	source: string;
	bin: BinOption | null;
	uom_id: string;
	qty: string;
	notes: string;
};

/** Gom các dòng đã ghi sổ của phiếu xuất theo (dòng định mức, lô), trừ phần đã trả */
function useReturnSources(order: ProductionOrderDetail, enabled: boolean) {
	const posted = order.issues.filter((i) => i.status === "POSTED");
	const issues = useQueries({
		queries: posted.map((i) => ({
			...issueDetailQueryOptions(i.id),
			enabled,
		})),
	});
	const sources = new Map<string, Source>();
	for (const issue of issues)
		for (const line of issue.data?.lines ?? []) {
			const key = `${line.material_id ?? line.item.id}:${line.lot.id}`;
			const prev = sources.get(key);
			sources.set(key, {
				key,
				material_id: line.material_id,
				item: line.item,
				lot: line.lot,
				bin: prev?.bin ?? line.bin,
				remaining: dec.add(prev?.remaining ?? 0, line.qty_base),
			});
		}
	for (const ret of order.returns)
		if (ret.status === "POSTED")
			for (const line of ret.lines) {
				const source =
					sources.get(`${line.material_id}:${line.lot.id}`) ??
					sources.get(`${line.item.id}:${line.lot.id}`);
				if (source) source.remaining = dec.sub(source.remaining, line.qty_base);
			}
	return {
		sources: [...sources.values()].filter((s) => dec.sign(s.remaining) > 0),
		isPending: issues.some((q) => q.isPending),
	};
}

/**
 * Trả nguyên vật liệu thừa về kho (lập + ghi sổ ngay). Mỗi dòng chọn lô đã xuất cho lệnh, vị trí
 * nhận đúng trạng thái QC của lô, lượng theo đơn vị chọn.
 */
export function ReturnDialog({
	open,
	onOpenChange,
	order,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	order: ProductionOrderDetail;
}) {
	const { createReturn } = useOrderMutations(order.id);
	const { sources, isPending } = useReturnSources(order, open);
	const sourceOf = (key: string) => sources.find((s) => s.key === key);

	const newRow = (source?: Source): Row => ({
		key: crypto.randomUUID(),
		source: source?.key ?? "",
		bin: source?.bin ?? null,
		uom_id: "",
		qty: "",
		notes: "",
	});

	const schema = z.object({
		returned_at: z
			.string()
			.refine(
				(v) => !v || new Date(v).getTime() <= Date.now() + 5 * 60_000,
				"Thời điểm trả không được sau hiện tại",
			),
		notes: z.string().max(2000, "Ghi chú tối đa 2000 ký tự"),
		rows: z
			.array(z.custom<Row>())
			.min(1, "Thêm ít nhất một dòng trả")
			.superRefine((rows, ctx) => {
				rows.forEach((r, i) => {
					const source = sourceOf(r.source);
					if (!source)
						ctx.addIssue({
							code: "custom",
							path: [i, "source"],
							message: "Chọn lô đã xuất",
						});
					if (!r.bin)
						ctx.addIssue({
							code: "custom",
							path: [i, "bin"],
							message: "Chọn vị trí nhận",
						});
					if (!isValidDecimal(r.qty, ORDER_QTY_LIMIT))
						ctx.addIssue({
							code: "custom",
							path: [i, "qty"],
							message: "Lượng > 0, tối đa 3 chữ số thập phân",
						});
					if (r.notes.length > 500)
						ctx.addIssue({
							code: "custom",
							path: [i, "notes"],
							message: "Ghi chú dòng tối đa 500 ký tự",
						});
				});
			}),
	});

	const form = useForm({
		defaultValues: { returned_at: "", notes: "", rows: [] as Row[] },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			try {
				await createReturn.mutateAsync({
					returned_at: fromDateTimeLocal(value.returned_at),
					notes: value.notes.trim() || null,
					lines: value.rows.map((r) => {
						const source = sourceOf(r.source) as Source;
						return {
							material_id: source.material_id ?? undefined,
							lot_id: source.lot.id,
							storage_bin_id: (r.bin as BinOption).id,
							uom_id: r.uom_id || undefined,
							qty: normalizeDecimal(r.qty),
							notes: r.notes.trim() || null,
						};
					}),
				});
				toast.add({ type: "success", title: "Đã trả vật tư về kho" });
				onOpenChange(false);
				form.reset();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`Trả vật tư cho lệnh ${order.order_number}`}
			description="Chỉ trả được lô đã xuất cho lệnh. Vị trí nhận theo trạng thái QC hiện tại của lô (đã duyệt → bảo quản, chờ QC → tạm trữ, không đạt → trả NCC / huỷ)."
			submitLabel="Trả về kho"
			className="sm:max-w-5xl"
		>
			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="returned_at">
					{(field) => (
						<TextFormField
							field={field}
							label="Thời điểm trả"
							type="datetime-local"
							description="Bỏ trống = bây giờ."
						/>
					)}
				</form.Field>
				<form.Field name="notes">
					{(field) => (
						<TextareaFormField
							field={field}
							label="Ghi chú"
							rows={1}
							maxLength={2000}
						/>
					)}
				</form.Field>
			</div>

			<form.Field name="rows" mode="array">
				{(rowsField) => (
					<div className="space-y-3">
						<FieldError errors={toFieldErrors(rowsField.state.meta.errors)} />
						{isPending ? (
							<p className="text-sm text-muted-foreground">
								Đang tải các lô đã xuất...
							</p>
						) : sources.length === 0 ? (
							<p className="text-sm text-muted-foreground">
								Không còn lô nào đã xuất mà chưa trả.
							</p>
						) : null}
						{rowsField.state.value.map((row, i) => {
							const source = sourceOf(row.source);
							return (
								<div
									key={row.key}
									className="grid gap-2 rounded-xl border p-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_7rem_8rem_2.25rem] md:items-start"
								>
									<form.Field
										name={`rows[${i}].source`}
										listeners={{
											onChange: ({ value }) => {
												const next = sourceOf(value);
												form.setFieldValue(`rows[${i}].bin`, next?.bin ?? null);
												form.setFieldValue(`rows[${i}].uom_id`, "");
											},
										}}
									>
										{(field) => (
											<CellField field={field}>
												<Select<string | null>
													value={field.state.value || null}
													onValueChange={(v) => field.handleChange(v ?? "")}
													items={sources.map((s) => ({
														value: s.key,
														label: `${s.item.code} · ${s.lot.lot_code}`,
													}))}
												>
													<SelectTrigger
														id={field.name}
														className="w-full"
														aria-invalid={field.state.meta.errors.length > 0}
													>
														<SelectValue placeholder="Chọn lô đã xuất..." />
													</SelectTrigger>
													<SelectContent>
														{sources.map((s) => (
															<SelectItem key={s.key} value={s.key}>
																<span className="flex flex-col">
																	<span>
																		{s.item.code} ·{" "}
																		<span className="font-mono">
																			{s.lot.lot_code}
																		</span>
																	</span>
																	<span className="text-xs text-muted-foreground">
																		còn trả được {formatNumber(s.remaining)}{" "}
																		{s.item.base_uom_code}
																	</span>
																</span>
															</SelectItem>
														))}
													</SelectContent>
												</Select>
											</CellField>
										)}
									</form.Field>
									<form.Field name={`rows[${i}].bin`}>
										{(field) => (
											<CellField field={field}>
												<BinCombobox
													id={field.name}
													value={field.state.value}
													onChange={field.handleChange}
													allowedTypes={
														source
															? transferBinTypesForLotStatus[source.lot.status]
															: undefined
													}
													itemType={source?.item.item_type}
													disabled={!source}
													placeholder="Vị trí nhận..."
													invalid={field.state.meta.errors.length > 0}
												/>
											</CellField>
										)}
									</form.Field>
									<form.Field name={`rows[${i}].qty`}>
										{(field) => (
											<CellInput
												field={field}
												inputMode="decimal"
												placeholder="Lượng"
											/>
										)}
									</form.Field>
									<form.Field name={`rows[${i}].uom_id`}>
										{(field) => (
											<UnitSelect
												id={field.name}
												itemId={source?.item.id}
												value={field.state.value}
												onChange={field.handleChange}
											/>
										)}
									</form.Field>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										className="mt-1"
										aria-label="Xoá dòng"
										onClick={() => rowsField.removeValue(i)}
									>
										<Trash2Icon />
									</Button>
									<form.Field name={`rows[${i}].notes`}>
										{(field) => (
											<CellInput
												field={field}
												className="space-y-1 md:col-span-4"
												placeholder="Ghi chú dòng"
												maxLength={500}
											/>
										)}
									</form.Field>
								</div>
							);
						})}
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={sources.length === 0}
							onClick={() =>
								rowsField.pushValue(
									newRow(sources.length === 1 ? sources[0] : undefined),
								)
							}
						>
							<PlusIcon />
							Thêm dòng
						</Button>
					</div>
				)}
			</form.Field>
		</FormDialog>
	);
}
