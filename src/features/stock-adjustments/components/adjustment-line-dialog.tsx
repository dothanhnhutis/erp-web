import { useForm } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import * as z from "zod";
import type {
	StockAdjustmentDetail,
	StockAdjustmentLine,
	UpdateAdjustmentLineInput,
} from "#/api/stock-adjustment-api";
import { FormDialog } from "#/components/common/form-dialog";
import {
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Field, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { toast } from "#/components/ui/toast";
import {
	type LotBinOption,
	LotBinSelect,
	LotCombobox,
	type LotOption,
} from "#/features/lots/components/lot-combobox";
import { lotFieldScan } from "#/features/scan/lot-field-scan";
import type { ScanPrefill } from "#/features/scan/prefill";
import { ScanFieldButton } from "#/features/scan/scan-button";
import { binPath } from "#/features/stock-docs/components/line-cells";
import {
	type AdjustmentDirection,
	adjustmentDirections,
	adjustmentReasonLabels,
	BASE_QTY_LIMIT,
	BASE_QTY_MESSAGE,
} from "#/features/stock-docs/constants";
import {
	BinCombobox,
	type BinOption,
} from "#/features/warehouse/components/warehouse-comboboxes";
import { dec } from "#/lib/decimal";
import { applyServerErrors } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import {
	decimalSchema,
	normalizeDecimal,
	optionalTextSchema,
	sameDecimal,
} from "#/lib/master-data";
import { useAdjustmentMutations } from "../hooks";

const directionLabels: Record<AdjustmentDirection, string> = {
	increase: "Tăng tồn",
	decrease: "Giảm tồn",
};

/** Lượng chênh có dấu → chiều + độ lớn */
function splitDelta(delta: string | undefined) {
	if (!delta) return { direction: undefined, qty: "" };
	const negative = delta.trim().startsWith("-");
	return {
		direction: (negative ? "decrease" : "increase") as AdjustmentDirection,
		qty: negative ? delta.trim().slice(1) : delta.trim(),
	};
}

/**
 * Thêm / sửa dòng điều chỉnh (phiếu nháp). Giảm: chọn vị trí lô đang có tồn; tăng: chọn vị trí bất
 * kỳ. Chiều theo lý do của phiếu. Không đổi được lô / vị trí của dòng.
 */
export function AdjustmentLineDialog({
	open,
	onOpenChange,
	adjustment,
	line,
	initialLot,
	prefill,
	onSaved,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	adjustment: StockAdjustmentDetail;
	line?: StockAdjustmentLine;
	/** Lô chọn sẵn khi thêm dòng (mở từ trang chi tiết lô) */
	initialLot?: LotOption;
	/** Điền sẵn lô / vị trí từ nhãn thùng / lô vừa quét */
	prefill?: ScanPrefill;
	/** Lưu xong — vd quét liên tục mở lại camera */
	onSaved?: () => void;
}) {
	const { addLine, updateLine } = useAdjustmentMutations(adjustment.id);
	const queryClient = useQueryClient();
	const directions = adjustmentDirections[adjustment.reason_code];
	const split = splitDelta(line?.qty_delta_base);

	const schema = z
		.object({
			lot: z.custom<LotOption | null>(),
			direction: z.string().min(1, "Vui lòng chọn chiều điều chỉnh"),
			from: z.custom<LotBinOption | null>(),
			bin: z.custom<BinOption | null>(),
			qty: decimalSchema(BASE_QTY_LIMIT, BASE_QTY_MESSAGE),
			notes: optionalTextSchema(500, "Ghi chú dòng"),
		})
		.superRefine((v, ctx) => {
			if (!directions.includes(v.direction as AdjustmentDirection))
				ctx.addIssue({
					code: "custom",
					path: ["direction"],
					message: `Lý do "${adjustmentReasonLabels[adjustment.reason_code]}" chỉ cho ${directions.map((d) => directionLabels[d].toLowerCase()).join(" / ")}`,
				});
			if (line) return;
			if (!v.lot)
				ctx.addIssue({
					code: "custom",
					path: ["lot"],
					message: "Vui lòng chọn lô",
				});
			if (v.direction === "decrease" && !v.from)
				ctx.addIssue({
					code: "custom",
					path: ["from"],
					message: "Vui lòng chọn vị trí đang có hàng",
				});
			if (v.direction === "increase" && !v.bin)
				ctx.addIssue({
					code: "custom",
					path: ["bin"],
					message: "Vui lòng chọn vị trí",
				});
			if (
				v.direction === "decrease" &&
				v.from?.qty_base !== undefined &&
				dec.gt(v.qty, v.from.qty_base)
			)
				ctx.addIssue({
					code: "custom",
					path: ["qty"],
					message: `Vượt tồn hiện có (${formatNumber(v.from.qty_base)})`,
				});
		});

	const form = useForm({
		defaultValues: {
			lot: (line
				? { ...line.lot, item: line.item }
				: (initialLot ?? prefill?.lot ?? null)) as LotOption | null,
			direction: (split.direction ??
				(directions.length === 1 ? directions[0] : "")) as string,
			from: (prefill?.from ?? null) as LotBinOption | null,
			bin: (prefill?.from?.bin ?? null) as BinOption | null,
			qty: split.qty,
			notes: line?.notes ?? "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const magnitude = normalizeDecimal(value.qty);
			const delta =
				value.direction === "decrease" ? `-${magnitude}` : magnitude;
			const notes = value.notes.trim();
			try {
				if (!line) {
					const binId =
						value.direction === "decrease"
							? (value.from as LotBinOption).bin.id
							: (value.bin as BinOption).id;
					await addLine.mutateAsync({
						lot_id: (value.lot as LotOption).id,
						storage_bin_id: binId,
						qty_delta_base: delta,
						notes: notes || null,
					});
					toast.add({ type: "success", title: "Đã thêm dòng" });
				} else {
					const patch: UpdateAdjustmentLineInput = {};
					if (!sameDecimal(delta, line.qty_delta_base))
						patch.qty_delta_base = delta;
					if (notes !== (line.notes ?? "")) patch.notes = notes;
					if (Object.keys(patch).length > 0)
						await updateLine.mutateAsync({ lineId: line.id, input: patch });
					toast.add({
						type: "success",
						title: `Đã cập nhật dòng ${line.line_no}`,
					});
				}
				onOpenChange(false);
				form.reset();
				onSaved?.();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	/** Quét: nhãn thùng / lô → lô (+ vị trí nếu lô chỉ ở một chỗ); nhãn vị trí → vị trí */
	const applyScan = async (result: Parameters<typeof lotFieldScan>[0]) => {
		const values = form.state.values;
		if (result.kind === "BIN" && values.direction === "increase") {
			if (!result.bin.is_usable)
				return { tone: "error" as const, text: "Vị trí đang ngừng dùng" };
			form.setFieldValue("bin", result.bin);
			return undefined;
		}
		const scan = await lotFieldScan(result, {
			queryClient,
			currentLotId: values.lot?.id,
			currentBinId: values.from?.bin.id ?? values.bin?.id,
			requireStock: !directions.includes("increase"),
		});
		if (scan.kind === "error") return scan.feedback;
		if (scan.kind === "bin") {
			form.setFieldValue("from", scan.from);
			return scan.feedback;
		}
		form.setFieldValue("lot", scan.prefill.lot);
		form.setFieldValue("from", scan.prefill.from);
		if (scan.prefill.from) form.setFieldValue("bin", scan.prefill.from.bin);
		return scan.feedback;
	};

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={line ? `Dòng ${line.line_no}` : "Thêm dòng điều chỉnh"}
			description={
				line
					? "Muốn đổi lô / vị trí: xoá dòng này rồi thêm dòng mới."
					: `Lý do của phiếu: ${adjustmentReasonLabels[adjustment.reason_code]}. Số lượng theo đơn vị cơ sở của hàng.`
			}
			submitLabel={line ? "Lưu" : "Thêm dòng"}
			className="sm:max-w-2xl"
		>
			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field
					name="lot"
					listeners={{
						onChange: () => {
							form.setFieldValue("from", null);
						},
					}}
				>
					{(field) => (
						<FormField field={field} label="Lô" required>
							<div className="flex gap-2">
								<LotCombobox
									id={field.name}
									className="min-w-0 flex-1"
									value={field.state.value}
									onChange={field.handleChange}
									// Chỉ tăng: lô đã hết tồn vẫn chọn được
									filter={
										directions.includes("increase")
											? undefined
											: { has_stock: true }
									}
									disabled={!!line}
									invalid={field.state.meta.errors.length > 0}
								/>
								{!line && (
									<ScanFieldButton
										accept={["PACKAGE", "LOT", "BIN"]}
										title="Quét nhãn thùng / lô / vị trí"
										onResult={applyScan}
									/>
								)}
							</div>
						</FormField>
					)}
				</form.Field>
				<form.Field name="direction">
					{(field) => (
						<SelectFormField
							field={field}
							label="Chiều"
							required
							options={directions.map((d) => ({
								value: d,
								label: directionLabels[d],
							}))}
							disabled={directions.length === 1}
						/>
					)}
				</form.Field>
			</div>

			<form.Subscribe
				selector={(s) =>
					[s.values.lot, s.values.direction, s.values.from] as const
				}
			>
				{([lot, direction, from]) => (
					<div className="grid gap-4 sm:grid-cols-2">
						{line ? (
							<Field>
								<FieldLabel>Vị trí</FieldLabel>
								<Input
									value={`${binPath(line.bin)} — ${line.bin.name}`}
									disabled
								/>
							</Field>
						) : direction === "increase" ? (
							<form.Field name="bin">
								{(field) => (
									<FormField
										field={field}
										label="Vị trí"
										required
										description="Vị trí nhận phần hàng tăng thêm."
									>
										<BinCombobox
											id={field.name}
											value={field.state.value}
											onChange={field.handleChange}
											itemType={lot?.item.item_type}
											disabled={!lot}
											invalid={field.state.meta.errors.length > 0}
										/>
									</FormField>
								)}
							</form.Field>
						) : (
							<form.Field name="from">
								{(field) => (
									<FormField field={field} label="Vị trí" required>
										<LotBinSelect
											id={field.name}
											lotId={lot?.id}
											value={field.state.value}
											onChange={field.handleChange}
											invalid={field.state.meta.errors.length > 0}
										/>
									</FormField>
								)}
							</form.Field>
						)}
						<form.Field name="qty">
							{(field) => (
								<TextFormField
									field={field}
									label={
										direction === "increase"
											? "Lượng tăng"
											: direction === "decrease"
												? "Lượng giảm"
												: "Số lượng"
									}
									required
									inputMode="decimal"
									suffix={lot?.item.base_uom_code}
									description={
										!line &&
										direction === "decrease" &&
										from?.qty_base !== undefined
											? `Đang có ${formatNumber(from.qty_base)} ở vị trí này.`
											: undefined
									}
								/>
							)}
						</form.Field>
					</div>
				)}
			</form.Subscribe>

			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Ghi chú dòng"
						rows={2}
						maxLength={500}
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
