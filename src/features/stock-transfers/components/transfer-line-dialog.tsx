import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type {
	StockTransferDetail,
	StockTransferLine,
	UpdateTransferLineInput,
} from "#/api/stock-transfer-api";
import { FormDialog } from "#/components/common/form-dialog";
import {
	FormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { toast } from "#/components/ui/toast";
import { UnitSelect } from "#/features/items/components/unit-select";
import {
	type LotBinOption,
	LotBinSelect,
	LotCombobox,
	type LotOption,
} from "#/features/lots/components/lot-combobox";
import {
	QTY_LIMIT,
	QTY_MESSAGE,
	transferBinTypesForLotStatus,
} from "#/features/stock-docs/constants";
import {
	BinCombobox,
	type BinOption,
} from "#/features/warehouse/components/warehouse-comboboxes";
import { applyServerErrors } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import {
	decimalSchema,
	normalizeDecimal,
	optionalTextSchema,
	sameDecimal,
} from "#/lib/master-data";
import { useTransferMutations } from "../hooks";

const schema = z
	.object({
		lot: z.custom<LotOption | null>().refine((v) => !!v, "Vui lòng chọn lô"),
		from: z
			.custom<LotBinOption | null>()
			.refine((v) => !!v, "Vui lòng chọn vị trí đi"),
		to_bin: z
			.custom<BinOption | null>()
			.refine((v) => !!v, "Vui lòng chọn vị trí đến"),
		uom_id: z.string(),
		qty: decimalSchema(QTY_LIMIT, QTY_MESSAGE),
		notes: optionalTextSchema(500, "Ghi chú dòng"),
	})
	.superRefine((v, ctx) => {
		if (!v.lot || !v.to_bin) return;
		if (!transferBinTypesForLotStatus[v.lot.status].includes(v.to_bin.bin_type))
			ctx.addIssue({
				code: "custom",
				path: ["to_bin"],
				message: "Loại vị trí đến không hợp trạng thái QC của lô",
			});
		if (v.from && v.from.bin.id === v.to_bin.id)
			ctx.addIssue({
				code: "custom",
				path: ["to_bin"],
				message: "Vị trí đến phải khác vị trí đi",
			});
	});

/** Thêm / sửa dòng chuyển kho (phiếu nháp). Không đổi được lô của dòng */
export function TransferLineDialog({
	open,
	onOpenChange,
	transfer,
	line,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	transfer: StockTransferDetail;
	line?: StockTransferLine;
}) {
	const { addLine, updateLine } = useTransferMutations(transfer.id);

	const form = useForm({
		defaultValues: {
			lot: (line ? { ...line.lot, item: line.item } : null) as LotOption | null,
			from: (line ? { bin: line.from_bin } : null) as LotBinOption | null,
			to_bin: (line?.to_bin ?? null) as BinOption | null,
			uom_id: line?.uom_id ?? "",
			qty: line?.qty ?? "",
			notes: line?.notes ?? "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const lot = value.lot as LotOption;
			const from = (value.from as LotBinOption).bin.id;
			const to = (value.to_bin as BinOption).id;
			const qty = normalizeDecimal(value.qty);
			const notes = value.notes.trim();
			try {
				if (!line) {
					await addLine.mutateAsync({
						lot_id: lot.id,
						from_bin_id: from,
						to_bin_id: to,
						uom_id: value.uom_id || undefined,
						qty,
						notes: notes || null,
					});
					toast.add({ type: "success", title: "Đã thêm dòng" });
				} else {
					const patch: UpdateTransferLineInput = {};
					if (from !== line.from_bin.id) patch.from_bin_id = from;
					if (to !== line.to_bin.id) patch.to_bin_id = to;
					if (value.uom_id && value.uom_id !== line.uom_id)
						patch.uom_id = value.uom_id;
					if (!sameDecimal(qty, line.qty)) patch.qty = qty;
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
			title={line ? `Dòng ${line.line_no}` : "Thêm dòng chuyển"}
			description={
				line
					? "Muốn đổi lô: xoá dòng này rồi thêm dòng mới."
					: "Chọn lô, vị trí đang chứa hàng và vị trí đến."
			}
			submitLabel={line ? "Lưu" : "Thêm dòng"}
			className="sm:max-w-2xl"
		>
			<form.Field
				name="lot"
				listeners={{
					// Đổi lô → chọn lại vị trí đi / đến và đơn vị
					onChange: () => {
						form.setFieldValue("from", null);
						form.setFieldValue("to_bin", null);
						form.setFieldValue("uom_id", "");
					},
				}}
			>
				{(field) => (
					<FormField field={field} label="Lô" required>
						<LotCombobox
							id={field.name}
							value={field.state.value}
							onChange={field.handleChange}
							filter={{ has_stock: true }}
							disabled={!!line}
							invalid={field.state.meta.errors.length > 0}
						/>
					</FormField>
				)}
			</form.Field>

			<form.Subscribe selector={(s) => [s.values.lot, s.values.from] as const}>
				{([lot, from]) => (
					<>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="from">
								{(field) => (
									<FormField field={field} label="Vị trí đi" required>
										<LotBinSelect
											id={field.name}
											lotId={lot?.id}
											value={field.state.value}
											onChange={field.handleChange}
											current={line?.from_bin}
											invalid={field.state.meta.errors.length > 0}
										/>
									</FormField>
								)}
							</form.Field>
							<form.Field name="to_bin">
								{(field) => (
									<FormField
										field={field}
										label="Vị trí đến"
										required
										description={
											lot
												? lot.status === "QUARANTINE"
													? "Lô chờ QC chỉ chuyển giữa các vị trí tạm trữ."
													: lot.status === "RELEASED"
														? "Lô đã duyệt chỉ chuyển vào vị trí lưu trữ."
														: "Lô không đạt chỉ chuyển vào vị trí trả hàng / huỷ."
												: undefined
										}
									>
										<BinCombobox
											id={field.name}
											value={field.state.value}
											onChange={field.handleChange}
											allowedTypes={
												lot
													? transferBinTypesForLotStatus[lot.status]
													: undefined
											}
											itemType={lot?.item.item_type}
											isBinDisabled={(b) => b.id === from?.bin.id}
											disabled={!lot}
											invalid={field.state.meta.errors.length > 0}
										/>
									</FormField>
								)}
							</form.Field>
						</div>

						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="qty">
								{(field) => (
									<TextFormField
										field={field}
										label="Số lượng"
										required
										inputMode="decimal"
										description={
											from?.qty_base !== undefined && lot
												? `Đang có ${formatNumber(from.qty_base)} ${lot.item.base_uom_code} ở vị trí đi.`
												: undefined
										}
									/>
								)}
							</form.Field>
							<form.Field name="uom_id">
								{(field) => (
									<FormField field={field} label="Đơn vị">
										<UnitSelect
											id={field.name}
											itemId={lot?.item.id}
											value={field.state.value}
											onChange={field.handleChange}
											current={
												line
													? { id: line.uom_id, code: line.uom_code }
													: undefined
											}
										/>
									</FormField>
								)}
							</form.Field>
						</div>
					</>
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
