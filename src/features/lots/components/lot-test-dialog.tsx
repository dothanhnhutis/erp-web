import { useForm, useStore } from "@tanstack/react-form";
import * as z from "zod";
import type { LotDetail, ReevaluationResult } from "#/api/lot-api";
import { FormDialog } from "#/components/common/form-dialog";
import {
	SelectFormField,
	type SelectOption,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { WarningBox } from "#/components/common/warning-box";
import { toast } from "#/components/ui/toast";
import { applyServerErrors } from "#/lib/form-errors";
import { todayVN } from "#/lib/format";
import { optionalTextSchema } from "#/lib/master-data";
import { useLotMutations } from "../hooks";
import { EvidenceFileField } from "./evidence-file-field";

const resultOptions: SelectOption<ReevaluationResult>[] = [
	{ value: "PASS", label: "Đạt", description: "Lô được bán bình thường" },
	{
		value: "FAIL",
		label: "Không đạt",
		description: "Khoá lô ngay, xem khách đã nhận để thu hồi",
	},
];

const schema = z
	.object({
		result: z.string().min(1, "Vui lòng chọn kết quả"),
		lab_name: optionalTextSchema(255, "Nơi kiểm nghiệm"),
		report_no: optionalTextSchema(100, "Số phiếu kết quả"),
		tested_on: z
			.string()
			.min(1, "Vui lòng nhập ngày kiểm")
			.refine((v) => v <= todayVN(), "Ngày kiểm không được sau hôm nay"),
		notes: optionalTextSchema(1000, "Ghi chú"),
		file: z
			.custom<File | null>()
			.refine((v) => !!v, "Vui lòng chọn file phiếu kiểm nghiệm"),
	})
	.refine((v) => v.result !== "FAIL" || !!v.notes.trim(), {
		path: ["notes"],
		message: "Vui lòng ghi chỉ tiêu không đạt",
	});

export function LotTestDialog({
	open,
	onOpenChange,
	lot,
	onFailed,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	lot: LotDetail;
	onFailed: () => void;
}) {
	const { recordTest } = useLotMutations(lot.id);
	const form = useForm({
		defaultValues: {
			result: "PASS" as string,
			lab_name: "",
			report_no: "",
			tested_on: todayVN(),
			notes: "",
			file: null as File | null,
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const failed = value.result === "FAIL";
			try {
				await recordTest.mutateAsync({
					result: value.result as ReevaluationResult,
					lab_name: value.lab_name.trim() || null,
					report_no: value.report_no.trim() || null,
					tested_on: value.tested_on,
					notes: value.notes.trim() || null,
					file: value.file as File,
				});
				toast.add({
					type: failed ? "warning" : "success",
					title: failed
						? `Lô ${lot.lot_code} không đạt, đã khoá lô`
						: `Đã lưu kết quả đạt cho lô ${lot.lot_code}`,
				});
				onOpenChange(false);
				form.reset();
				if (failed) onFailed();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const failed = useStore(form.store, (s) => s.values.result === "FAIL");

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`Kết quả kiểm nghiệm lô ${lot.lot_code}`}
			description="Kết quả được lưu kèm phiếu kiểm nghiệm và không sửa / xoá được sau khi chốt."
			submitLabel={failed ? "Chốt không đạt" : "Chốt đạt"}
			className="sm:max-w-2xl"
		>
			{failed && (
				<WarningBox>
					Lô sẽ bị khoá, không xuất được nữa. Sau khi chốt, hệ thống mở danh
					sách khách đã nhận lô này.
				</WarningBox>
			)}
			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="result">
					{(field) => (
						<SelectFormField
							field={field}
							label="Kết quả"
							required
							options={resultOptions}
						/>
					)}
				</form.Field>
				<form.Field name="tested_on">
					{(field) => (
						<TextFormField
							field={field}
							label="Ngày kiểm"
							type="date"
							required
						/>
					)}
				</form.Field>
				<form.Field name="lab_name">
					{(field) => (
						<TextFormField
							field={field}
							label="Nơi kiểm nghiệm"
							maxLength={255}
						/>
					)}
				</form.Field>
				<form.Field name="report_no">
					{(field) => (
						<TextFormField
							field={field}
							label="Số phiếu kết quả"
							maxLength={100}
						/>
					)}
				</form.Field>
			</div>
			<form.Field name="file">
				{(field) => (
					<EvidenceFileField
						field={field}
						label="Phiếu kiểm nghiệm"
						hint="Phiếu kết quả kiểm nghiệm"
					/>
				)}
			</form.Field>
			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label={failed ? "Chỉ tiêu không đạt" : "Ghi chú"}
						required={failed}
						rows={3}
						maxLength={1000}
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
