import { useForm, useStore } from "@tanstack/react-form";
import { useState } from "react";
import * as z from "zod";
import type {
	StockCountDetail,
	StockCountLine,
	UpdateCountLineInput,
} from "#/api/stock-count-api";
import { CodeNameBox } from "#/components/common/code-name";
import { FormDialog } from "#/components/common/form-dialog";
import {
	FormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { Field, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { toast } from "#/components/ui/toast";
import {
	LotCombobox,
	type LotOption,
} from "#/features/lots/components/lot-combobox";
import { lotProblem } from "#/features/scan/prefill";
import { ScanFieldButton } from "#/features/scan/scan-button";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { BASE_QTY_LIMIT } from "#/features/stock-docs/constants";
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
import { useCountMutations } from "../hooks";

export const COUNT_QTY_LIMIT = { ...BASE_QTY_LIMIT, allowZero: true };
export const COUNT_QTY_MESSAGE =
	"Số đếm phải từ 0 trở lên, tối đa 12 chữ số phần nguyên và 6 chữ số thập phân";

const editSchema = z.object({
	counted: decimalSchema(COUNT_QTY_LIMIT, COUNT_QTY_MESSAGE),
	notes: optionalTextSchema(500, "Ghi chú dòng"),
});

export function CountLineDialog({
	open,
	onOpenChange,
	count,
	line: opened,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	count: StockCountDetail;
	line: StockCountLine | null;
}) {
	const { updateLine } = useCountMutations(count.id);
	const [line, setLine] = useState(opened);
	const latest = count.lines.find((l) => l.id === line?.id);
	const form = useForm({
		defaultValues: {
			counted: line?.counted_qty_base ?? "",
			notes: line?.notes ?? "",
		},
		validators: { onSubmit: editSchema },
		onSubmit: async ({ value }) => {
			if (!line) return;
			const counted = normalizeDecimal(value.counted);
			const notes = value.notes.trim();
			const patch: UpdateCountLineInput = { revision: line.revision };
			if (
				line.counted_qty_base === null ||
				!sameDecimal(counted, line.counted_qty_base)
			)
				patch.counted_qty_base = counted;
			if (notes !== (line.notes ?? "")) patch.notes = notes;
			try {
				if (patch.counted_qty_base !== undefined || patch.notes !== undefined)
					await updateLine.mutateAsync({ lineId: line.id, input: patch });
				toast.add({
					type: "success",
					title: `Đã cập nhật dòng ${line.line_no}`,
				});
				onOpenChange(false);
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	const isSubmitting = useStore(form.store, (s) => s.isSubmitting);
	const outdated =
		open && !isSubmitting && line && latest && latest.revision > line.revision
			? latest
			: null;

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={line ? `Dòng ${line.line_no}` : "Dòng đếm"}
			description="Số đếm theo đơn vị cơ sở của hàng."
			submitLabel="Lưu"
		>
			{line && (
				<div className="grid gap-4 sm:grid-cols-2">
					<Field>
						<FieldLabel>Hàng / lô</FieldLabel>
						<CodeNameBox
							name={line.item.name}
							code={line.item.code}
							note={`Lô ${line.lot.lot_code}`}
						/>
					</Field>
					<Field>
						<FieldLabel>Vị trí</FieldLabel>
						<Input value={binPath(line.bin)} disabled />
					</Field>
				</div>
			)}
			{outdated && (
				<div
					role="alert"
					className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
				>
					<p className="min-w-0 flex-1">
						Dòng này vừa có số mới:{" "}
						{outdated.counted_qty_base === null
							? "chưa đếm"
							: `${formatNumber(outdated.counted_qty_base)} ${outdated.item.base_uom_code}`}
						{outdated.notes && ` · ${outdated.notes}`}
					</p>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => {
							setLine(outdated);
							form.reset({
								counted: outdated.counted_qty_base ?? "",
								notes: outdated.notes ?? "",
							});
						}}
					>
						Tải số mới
					</Button>
				</div>
			)}
			<form.Field name="counted">
				{(field) => (
					<TextFormField
						field={field}
						label="Số đếm"
						required
						inputMode="decimal"
						suffix={line?.item.base_uom_code}
					/>
				)}
			</form.Field>
			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Ghi chú dòng"
						rows={2}
						maxLength={500}
						placeholder="vd Thùng móp, nhãn mờ..."
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}

const addSchema = z.object({
	lot: z.custom<LotOption | null>().refine((v) => !!v, "Vui lòng chọn lô"),
	bin: z.custom<BinOption | null>().refine((v) => !!v, "Vui lòng chọn vị trí"),
	counted: decimalSchema(
		BASE_QTY_LIMIT,
		"Số đếm phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 6 chữ số thập phân",
	),
	notes: optionalTextSchema(500, "Ghi chú dòng"),
	package_code: z.string(),
});

export function countScopeProblem(count: StockCountDetail, bin: BinOption) {
	if (bin.location.id !== count.location.id)
		return `Vị trí ${binPath(bin)} không thuộc kho ${count.location.code} của phiếu`;
	if (count.zone && bin.zone.id !== count.zone.id)
		return `Vị trí ${binPath(bin)} không thuộc khu vực ${count.zone.code} của phiếu`;
	if (count.bin && bin.id !== count.bin.id)
		return `Phiếu chỉ kiểm vị trí ${count.bin.code}`;
	return null;
}

export type FoundLotPrefill = {
	lot: LotOption;
	bin: BinOption | null;
	counted?: string;
	packageCode?: string;
};

export function AddFoundLotDialog({
	open,
	onOpenChange,
	count,
	prefill,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	count: StockCountDetail;
	prefill?: FoundLotPrefill;
}) {
	const { addLine } = useCountMutations(count.id);
	const form = useForm({
		defaultValues: {
			lot: (prefill?.lot ?? null) as LotOption | null,
			bin: (prefill?.bin ?? null) as BinOption | null,
			counted: prefill?.counted ?? "",
			notes: "",
			package_code: prefill?.packageCode ?? "",
		},
		validators: { onSubmit: addSchema },
		onSubmit: async ({ value }) => {
			const notes = value.notes.trim();
			try {
				await addLine.mutateAsync({
					lot_id: (value.lot as LotOption).id,
					storage_bin_id: (value.bin as BinOption).id,
					counted_qty_base: normalizeDecimal(value.counted),
					notes: notes || null,
					package_code: value.package_code || undefined,
				});
				toast.add({ type: "success", title: "Đã thêm lô tìm thấy" });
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
			title="Thêm lô tìm thấy"
			description="Lô có trên kệ nhưng không có trong danh sách đếm (tồn sổ = 0 tại vị trí đó). Vị trí phải nằm trong phạm vi kiểm kê."
			submitLabel="Thêm dòng"
			className="sm:max-w-2xl"
		>
			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field
					name="lot"
					listeners={{
						onChange: () => form.setFieldValue("package_code", ""),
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
									invalid={field.state.meta.errors.length > 0}
								/>
								<ScanFieldButton
									accept={["PACKAGE", "LOT"]}
									title="Quét nhãn thùng / lô"
									onResult={(result) => {
										if (result.kind !== "PACKAGE" && result.kind !== "LOT")
											return undefined;
										const problem = lotProblem(result.lot, {});
										if (problem) return { tone: "error", text: problem };
										if (result.lot.id !== field.state.value?.id)
											field.handleChange(result.lot);
										if (
											result.kind === "PACKAGE" &&
											!form.getFieldValue("counted")
										) {
											form.setFieldValue("counted", result.package.qty_base);
											form.setFieldValue(
												"package_code",
												result.package.package_code,
											);
										}
										return undefined;
									}}
								/>
							</div>
						</FormField>
					)}
				</form.Field>
				<form.Field name="bin">
					{(field) => (
						<FormField field={field} label="Vị trí" required>
							<form.Subscribe selector={(s) => s.values.lot}>
								{(lot) => (
									<div className="flex gap-2">
										<BinCombobox
											id={field.name}
											className="min-w-0 flex-1"
											value={field.state.value}
											onChange={field.handleChange}
											itemType={lot?.item.item_type}
											locationId={count.location.id}
											zoneId={count.zone?.id}
											isBinDisabled={(b) =>
												!!count.bin && b.id !== count.bin.id
											}
											invalid={field.state.meta.errors.length > 0}
										/>
										<ScanFieldButton
											accept={["BIN"]}
											title="Quét nhãn vị trí"
											onResult={(result) => {
												if (result.kind !== "BIN") return undefined;
												const problem = countScopeProblem(count, result.bin);
												if (problem) return { tone: "error", text: problem };
												field.handleChange(result.bin);
												return undefined;
											}}
										/>
									</div>
								)}
							</form.Subscribe>
						</FormField>
					)}
				</form.Field>
			</div>
			<form.Subscribe selector={(s) => s.values.lot}>
				{(lot) => (
					<form.Field name="counted">
						{(field) => (
							<TextFormField
								field={field}
								label="Số đếm"
								required
								inputMode="decimal"
								suffix={lot?.item.base_uom_code}
							/>
						)}
					</form.Field>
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
