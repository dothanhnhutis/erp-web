import { useForm } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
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
import { lotFieldScan } from "#/features/scan/lot-field-scan";
import type { ScanPrefill } from "#/features/scan/prefill";
import { ScanFieldButton } from "#/features/scan/scan-button";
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

/** Vị trí đến không dùng được cho lô → lý do */
export function toBinProblem(
	lot: Pick<LotOption, "status">,
	from: LotBinOption | null,
	bin: BinOption,
) {
	if (!bin.is_usable) return "Vị trí đến đang ngừng dùng";
	if (from && from.bin.id === bin.id) return "Vị trí đến phải khác vị trí đi";
	if (!transferBinTypesForLotStatus[lot.status].includes(bin.bin_type))
		return "Loại vị trí đến không hợp trạng thái QC của lô";
	return null;
}

/** Thêm / sửa dòng chuyển kho (phiếu nháp). Không đổi được lô của dòng */
export function TransferLineDialog({
	open,
	onOpenChange,
	transfer,
	line,
	prefill,
	prefillToBin,
	onSaved,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	transfer: StockTransferDetail;
	line?: StockTransferLine;
	/** Điền sẵn lô / vị trí đi / SL từ nhãn thùng / lô vừa quét */
	prefill?: ScanPrefill;
	/** Vị trí đến từ nhãn vị trí vừa quét */
	prefillToBin?: BinOption;
	/** Lưu xong — vd quét liên tục mở lại camera */
	onSaved?: () => void;
}) {
	const { addLine, updateLine } = useTransferMutations(transfer.id);
	const queryClient = useQueryClient();

	const form = useForm({
		defaultValues: {
			lot: (line
				? { ...line.lot, item: line.item }
				: (prefill?.lot ?? null)) as LotOption | null,
			from: (line
				? { bin: line.from_bin }
				: (prefill?.from ?? null)) as LotBinOption | null,
			to_bin: (line?.to_bin ?? prefillToBin ?? null) as BinOption | null,
			uom_id: line?.uom_id ?? "",
			qty: line?.qty ?? prefill?.qty ?? "",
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
				onSaved?.();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	/** Quét ô lô: nhãn thùng / lô → lô (+ vị trí đi, SL thùng); nhãn vị trí → vị trí đi */
	const scanLot = async (result: Parameters<typeof lotFieldScan>[0]) => {
		const values = form.state.values;
		const scan = await lotFieldScan(result, {
			queryClient,
			currentLotId: values.lot?.id,
			currentBinId: values.from?.bin.id,
		});
		if (scan.kind === "error") return scan.feedback;
		if (scan.kind === "bin") {
			form.setFieldValue("from", scan.from);
			return scan.feedback;
		}
		const toBin = values.to_bin;
		form.setFieldValue("lot", scan.prefill.lot);
		form.setFieldValue("from", scan.prefill.from);
		// Giữ vị trí đến đã chọn nếu vẫn hợp trạng thái lô mới
		if (
			toBin &&
			transferBinTypesForLotStatus[scan.prefill.lot.status].includes(
				toBin.bin_type,
			)
		)
			form.setFieldValue("to_bin", toBin);
		if (scan.prefill.qty) form.setFieldValue("qty", scan.prefill.qty);
		return scan.feedback;
	};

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
						<div className="flex gap-2">
							<LotCombobox
								id={field.name}
								className="min-w-0 flex-1"
								value={field.state.value}
								onChange={field.handleChange}
								filter={{ has_stock: true }}
								disabled={!!line}
								invalid={field.state.meta.errors.length > 0}
							/>
							{!line && (
								<ScanFieldButton
									accept={["PACKAGE", "LOT", "BIN"]}
									title="Quét nhãn thùng / lô / vị trí đi"
									onResult={scanLot}
								/>
							)}
						</div>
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
														: lot.status === "RETEST"
															? "Lô chờ kiểm nghiệm lại chỉ chuyển vào vị trí lưu trữ hoặc tạm trữ."
															: "Lô không đạt chỉ chuyển vào vị trí trả hàng / huỷ."
												: undefined
										}
									>
										<div className="flex gap-2">
											<BinCombobox
												id={field.name}
												className="min-w-0 flex-1"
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
											<ScanFieldButton
												accept={["BIN"]}
												title="Quét nhãn vị trí đến"
												disabled={!lot}
												onResult={(result) => {
													if (result.kind !== "BIN" || !lot) return undefined;
													const problem = toBinProblem(lot, from, result.bin);
													if (problem) return { tone: "error", text: problem };
													field.handleChange(result.bin);
													return undefined;
												}}
											/>
										</div>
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
