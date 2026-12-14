import { useForm, useStore } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { FileUpIcon } from "lucide-react";
import * as z from "zod";
import type {
	Lot,
	LotDetail,
	ReevaluationMethod,
	ReevaluationResult,
} from "#/api/lot-api";
import { FormDialog } from "#/components/common/form-dialog";
import {
	SelectFormField,
	type SelectOption,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Checkbox } from "#/components/ui/checkbox";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "#/components/ui/field";
import { toast } from "#/components/ui/toast";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import { formatFileSize, todayVN } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { useLotMutations } from "../hooks";
import { lotsListQueryOptions } from "../queries";

const MAX_BYTES = 20 * 1024 * 1024;
const ACCEPT = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const ACCEPT_EXT = /\.(pdf|jpe?g|png|webp)$/i;

export const reevaluationMethodLabels: Record<ReevaluationMethod, string> = {
	VENDOR_COA: "COA / thư gia hạn của NCC",
	IN_HOUSE: "Tự kiểm nghiệm",
	EXTERNAL_LAB: "Gửi kiểm nghiệm",
};

export const reevaluationResultLabels: Record<ReevaluationResult, string> = {
	PASS: "Đạt",
	FAIL: "Không đạt",
};

const resultOptions: SelectOption<ReevaluationResult>[] = [
	{
		value: "PASS",
		label: "Đạt",
		description: "Duyệt lại lô (gia hạn nếu cần)",
	},
	{ value: "FAIL", label: "Không đạt", description: "Loại lô" },
];

/** HSD dạng tháng (`YYYY-MM`) hết hạn từ ngày 01 → so sánh như ngày `YYYY-MM-01` */
function expiryDay(value: string | null): string | null {
	if (!value) return null;
	return value.length === 7 ? `${value}-01` : value;
}

/** Lô đánh giá lại được: chờ kiểm nghiệm lại, hoặc chờ QC mà đã hết hạn (luật của BE) */
export function canReevaluate(lot: Pick<Lot, "status" | "is_expired">) {
	return (
		lot.status === "RETEST" || (lot.status === "QUARANTINE" && lot.is_expired)
	);
}

function buildSchema(lot: LotDetail) {
	const today = todayVN();
	const current = expiryDay(lot.expiry_date);
	return z
		.object({
			method: z.string().min(1, "Vui lòng chọn cách đánh giá lại"),
			lab_name: z.string().max(255, "Tối đa 255 ký tự"),
			report_no: z.string().max(100, "Tối đa 100 ký tự"),
			tested_on: z
				.string()
				.min(1, "Vui lòng nhập ngày kiểm")
				.refine((v) => v <= today, "Ngày kiểm không được sau hôm nay"),
			result: z.string().min(1, "Vui lòng chọn kết quả"),
			new_expiry_date: z.string(),
			new_retest_date: z.string(),
			notes: z.string().max(1000, "Tối đa 1000 ký tự"),
			file: z.custom<File | null>(),
			also_lot_ids: z.array(z.string()),
		})
		.superRefine((v, ctx) => {
			const issue = (path: string, message: string) =>
				ctx.addIssue({ code: "custom", path: [path], message });
			if (!v.file) issue("file", "Vui lòng chọn file bằng chứng");
			if (v.method === "EXTERNAL_LAB" && !v.lab_name.trim())
				issue("lab_name", "Vui lòng nhập nơi kiểm nghiệm");
			if (v.result === "FAIL") {
				if (!v.notes.trim())
					issue("notes", "Vui lòng ghi lý do / chỉ tiêu không đạt");
				return;
			}
			if (lot.is_expired && !v.new_expiry_date)
				issue("new_expiry_date", "Lô đã hết hạn: nhập hạn dùng mới");
			if (v.new_expiry_date) {
				if (v.new_expiry_date <= today)
					issue("new_expiry_date", "Hạn dùng mới phải sau hôm nay");
				else if (current && v.new_expiry_date <= current)
					issue("new_expiry_date", "Hạn dùng mới phải sau hạn dùng hiện tại");
			}
			if (v.new_retest_date) {
				const limit = v.new_expiry_date || current;
				if (v.new_retest_date <= today)
					issue("new_retest_date", "Ngày kiểm lại phải sau hôm nay");
				else if (limit && v.new_retest_date >= limit)
					issue("new_retest_date", "Ngày kiểm lại phải trước hạn dùng");
			}
		});
}

/**
 * Chốt kết quả đánh giá lại lô (quyền LOT_QC): kèm file bằng chứng (COA mới / thư gia hạn
 * của NCC, kết quả tự kiểm, phiếu kết quả kiểm nghiệm). Đạt → duyệt lại + HSD mới; không đạt
 * → loại lô. Cách "COA NCC" áp chung được cho các lô nội bộ khác cùng lô NCC.
 */
export function ReevaluateDialog({
	open,
	onOpenChange,
	lot,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	lot: LotDetail;
}) {
	const { reevaluate } = useLotMutations(lot.id);
	const bought = !lot.production_order_id && !!lot.vendor_lot;
	const methodOptions: SelectOption<ReevaluationMethod>[] = [
		...(bought
			? [
					{
						value: "VENDOR_COA" as const,
						label: reevaluationMethodLabels.VENDOR_COA,
						description: "NCC cấp COA mới / xác nhận gia hạn",
					},
				]
			: []),
		{
			value: "IN_HOUSE",
			label: reevaluationMethodLabels.IN_HOUSE,
			description: "Phòng QC của nhà máy kiểm",
		},
		{
			value: "EXTERNAL_LAB",
			label: reevaluationMethodLabels.EXTERNAL_LAB,
			description: "Gửi mẫu tới đơn vị kiểm nghiệm bên ngoài",
		},
	];
	const extensions = lot.reevaluations.filter((r) => r.new_expiry_date).length;

	const form = useForm({
		defaultValues: {
			method: (bought ? "VENDOR_COA" : "IN_HOUSE") as string,
			lab_name: "",
			report_no: "",
			tested_on: todayVN(),
			result: "PASS" as string,
			new_expiry_date: "",
			new_retest_date: "",
			notes: "",
			file: null as File | null,
			also_lot_ids: [] as string[],
		},
		validators: { onSubmit: buildSchema(lot) },
		onSubmit: async ({ value }) => {
			const pass = value.result === "PASS";
			try {
				await reevaluate.mutateAsync({
					method: value.method as ReevaluationMethod,
					lab_name:
						value.method === "EXTERNAL_LAB" ? value.lab_name.trim() : null,
					report_no: value.report_no.trim() || null,
					tested_on: value.tested_on,
					result: value.result as ReevaluationResult,
					new_expiry_date: pass ? value.new_expiry_date || null : null,
					new_retest_date: pass ? value.new_retest_date || null : null,
					notes: value.notes.trim() || null,
					also_lot_ids:
						value.method === "VENDOR_COA" ? value.also_lot_ids : undefined,
					file: value.file as File,
				});
				const count =
					1 + (value.method === "VENDOR_COA" ? value.also_lot_ids.length : 0);
				toast.add({
					type: "success",
					title: pass
						? `Đã duyệt lại ${count > 1 ? `${count} lô` : `lô ${lot.lot_code}`}`
						: `Đã loại ${count > 1 ? `${count} lô` : `lô ${lot.lot_code}`}`,
					description:
						pass && value.new_expiry_date
							? "Hạn dùng đã đổi — nhớ in lại nhãn thùng / nhãn lô (tab Thùng)."
							: undefined,
				});
				onOpenChange(false);
				form.reset();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const method = useStore(form.store, (s) => s.values.method);
	const result = useStore(form.store, (s) => s.values.result);

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`Đánh giá lại lô ${lot.lot_code}`}
			description="Kết quả được lưu kèm file bằng chứng và không sửa / xoá được sau khi chốt."
			submitLabel={result === "FAIL" ? "Chốt không đạt" : "Chốt đạt"}
			className="sm:max-w-2xl"
		>
			<div className="grid gap-x-4 gap-y-1 rounded-2xl bg-muted/50 px-3 py-2 text-sm sm:grid-cols-2">
				<span>
					Hạn dùng hiện tại:{" "}
					<span
						className={lot.is_expired ? "font-medium text-destructive" : ""}
					>
						{formatPartialDate(lot.expiry_date)}
						{lot.is_expired && " (đã hết hạn)"}
					</span>
				</span>
				{lot.vendor_lot?.expiry_date && lot.expiry_extended && (
					<span>
						HSD gốc của NCC: {formatPartialDate(lot.vendor_lot.expiry_date)}
					</span>
				)}
				<span>Đã gia hạn: {extensions} lần</span>
			</div>

			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="method">
					{(field) => (
						<SelectFormField
							field={field}
							label="Cách đánh giá lại"
							required
							options={methodOptions}
						/>
					)}
				</form.Field>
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
				{method === "EXTERNAL_LAB" && (
					<form.Field name="lab_name">
						{(field) => (
							<TextFormField
								field={field}
								label="Nơi kiểm nghiệm"
								required
								maxLength={255}
							/>
						)}
					</form.Field>
				)}
				<form.Field name="report_no">
					{(field) => (
						<TextFormField
							field={field}
							label={
								method === "VENDOR_COA" ? "Số COA / số thư" : "Số phiếu kết quả"
							}
							maxLength={100}
						/>
					)}
				</form.Field>
				<form.Field name="tested_on">
					{(field) => (
						<TextFormField
							field={field}
							label={method === "VENDOR_COA" ? "Ngày COA" : "Ngày kiểm"}
							type="date"
							required
						/>
					)}
				</form.Field>
				{result === "PASS" && (
					<>
						<form.Field name="new_expiry_date">
							{(field) => (
								<TextFormField
									field={field}
									label="Hạn dùng mới"
									type="date"
									required={lot.is_expired}
									description={
										lot.is_expired
											? "Bắt buộc: lô đã hết hạn."
											: "Bỏ trống = giữ hạn dùng hiện tại."
									}
								/>
							)}
						</form.Field>
						<form.Field name="new_retest_date">
							{(field) => (
								<TextFormField
									field={field}
									label="Ngày kiểm lại"
									type="date"
									description="Tuỳ chọn; phải trước hạn dùng."
								/>
							)}
						</form.Field>
					</>
				)}
			</div>

			<form.Field name="file">
				{(field) => {
					const file = field.state.value;
					return (
						<Field data-invalid={field.state.meta.errors.length > 0}>
							<FieldLabel htmlFor={field.name}>
								File bằng chứng<span className="text-destructive">*</span>
							</FieldLabel>
							<label
								htmlFor={field.name}
								className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed p-4 text-sm transition-colors hover:bg-muted/50"
							>
								<FileUpIcon className="size-5 shrink-0 text-muted-foreground" />
								{file ? (
									<span className="min-w-0">
										<span className="block truncate font-medium">
											{file.name}
										</span>
										<span className="text-xs text-muted-foreground">
											{formatFileSize(file.size)}
										</span>
									</span>
								) : (
									<span className="text-muted-foreground">
										{method === "VENDOR_COA"
											? "COA mới / thư gia hạn của NCC"
											: "Phiếu kết quả kiểm nghiệm"}{" "}
										— PDF hoặc ảnh, tối đa 20 MB
									</span>
								)}
							</label>
							<input
								id={field.name}
								type="file"
								accept={[
									...ACCEPT,
									".pdf",
									".jpg",
									".jpeg",
									".png",
									".webp",
								].join(",")}
								className="sr-only"
								onChange={(e) => {
									const picked = e.target.files?.[0] ?? null;
									e.target.value = "";
									if (!picked) return;
									if (
										!ACCEPT.includes(picked.type) &&
										!ACCEPT_EXT.test(picked.name)
									) {
										toast.add({
											type: "error",
											title: "Chỉ nhận PDF hoặc ảnh",
										});
										return;
									}
									if (picked.size > MAX_BYTES) {
										toast.add({ type: "error", title: "File tối đa 20 MB" });
										return;
									}
									field.handleChange(picked);
								}}
							/>
							<FieldError errors={toFieldErrors(field.state.meta.errors)} />
						</Field>
					);
				}}
			</form.Field>

			{method === "VENDOR_COA" && lot.vendor_lot && (
				<form.Field name="also_lot_ids">
					{(field) => (
						<SiblingLots
							lot={lot}
							vendorLotId={lot.vendor_lot?.id ?? ""}
							value={field.state.value}
							onChange={field.handleChange}
						/>
					)}
				</form.Field>
			)}

			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label={result === "FAIL" ? "Lý do không đạt" : "Ghi chú"}
						required={result === "FAIL"}
						rows={3}
						maxLength={1000}
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}

/** Các lô nội bộ khác cùng lô NCC đang chờ đánh giá lại: tick để áp chung COA của NCC */
function SiblingLots({
	lot,
	vendorLotId,
	value,
	onChange,
}: {
	lot: LotDetail;
	vendorLotId: string;
	value: string[];
	onChange: (next: string[]) => void;
}) {
	const { data } = useQuery(
		lotsListQueryOptions({ vendor_lot_id: vendorLotId, page_size: 100 }),
	);
	const candidates = (data?.items ?? []).filter(
		(l) => l.id !== lot.id && canReevaluate(l),
	);
	if (candidates.length === 0) return null;
	const toggle = (id: string, checked: boolean) =>
		onChange(checked ? [...value, id] : value.filter((v) => v !== id));
	return (
		<Field>
			<FieldLabel>Áp chung cho lô khác cùng lô NCC</FieldLabel>
			<FieldDescription>
				COA của NCC dùng cho cả lô NCC {lot.vendor_lot?.vendor_lot_code}. Lô
				không chọn vẫn giữ trạng thái hiện tại.
			</FieldDescription>
			<div className="space-y-2 rounded-2xl border p-3">
				{candidates.map((l) => (
					<div key={l.id} className="flex items-center gap-2 text-sm">
						<Checkbox
							id={`also-${l.id}`}
							checked={value.includes(l.id)}
							onCheckedChange={(checked) => toggle(l.id, !!checked)}
						/>
						<label htmlFor={`also-${l.id}`} className="flex items-center gap-2">
							<span className="font-mono">{l.lot_code}</span>
							<span className="text-xs text-muted-foreground">
								HSD {formatPartialDate(l.expiry_date)}
								{l.is_expired && " (đã hết hạn)"}
							</span>
						</label>
					</div>
				))}
			</div>
		</Field>
	);
}
