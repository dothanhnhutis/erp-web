import { useForm } from "@tanstack/react-form";
import { FileUpIcon } from "lucide-react";
import * as z from "zod";
import type {
	DocType,
	ItemDocument,
	UpdateItemDocumentInput,
} from "#/api/item-api";
import type { VendorRef } from "#/api/vendor-api";
import { FormDialog } from "#/components/common/form-dialog";
import {
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "#/components/ui/field";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { VendorCombobox } from "#/features/vendors/components/vendor-combobox";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import { formatFileSize } from "#/lib/format";
import { changedFields, optionalTextSchema } from "#/lib/master-data";
import { docTypeOptions } from "../constants";
import { useDocumentMutations } from "../hooks";

const MAX_BYTES = 20 * 1024 * 1024;
const ACCEPT = [
	"application/pdf",
	"application/msword",
	"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const ACCEPT_EXT = /\.(pdf|docx?)$/i;

const schema = z
	.object({
		file: z.custom<File | null>(),
		doc_type: z.string().min(1, "Vui lòng chọn loại tài liệu"),
		title: optionalTextSchema(255, "Tiêu đề"),
		vendor: z.custom<VendorRef | null>(),
		version: optionalTextSchema(50, "Phiên bản"),
		issued_on: z.string(),
		expires_on: z.string(),
		notes: optionalTextSchema(1000, "Ghi chú"),
	})
	.refine((v) => !v.issued_on || !v.expires_on || v.expires_on >= v.issued_on, {
		path: ["expires_on"],
		message: "Ngày hết hạn không được trước ngày ban hành",
	});

/**
 * Upload tài liệu mới (`document` vắng mặt) hoặc sửa thông tin tài liệu.
 * Không thay được file của tài liệu đã có: upload bản mới (bản cũ giữ trong lịch sử).
 */
export function DocumentDialog({
	open,
	onOpenChange,
	itemId,
	document,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	itemId: string;
	document?: ItemDocument;
}) {
	const canPickVendor = usePermission("VENDOR_VIEW");
	const { upload, update } = useDocumentMutations(itemId);

	const form = useForm({
		defaultValues: {
			file: null as File | null,
			doc_type: (document?.doc_type ?? "") as string,
			title: document?.title ?? "",
			vendor: (document?.vendor ?? null) as VendorRef | null,
			version: document?.version ?? "",
			issued_on: document?.issued_on ?? "",
			expires_on: document?.expires_on ?? "",
			notes: document?.notes ?? "",
		},
		validators: {
			onSubmit: document
				? schema
				: schema.refine((v) => !!v.file, {
						path: ["file"],
						message: "Vui lòng chọn file",
					}),
		},
		onSubmit: async ({ value }) => {
			const fields = {
				doc_type: value.doc_type as DocType,
				title: value.title.trim(),
				version: value.version.trim(),
				notes: value.notes.trim(),
			};
			try {
				if (!document) {
					await upload.mutateAsync({
						file: value.file as File,
						...fields,
						vendor_id: value.vendor?.id,
						issued_on: value.issued_on || undefined,
						expires_on: value.expires_on || undefined,
					});
					toast.add({ type: "success", title: "Đã tải lên tài liệu" });
				} else {
					const patch: UpdateItemDocumentInput = changedFields(
						fields,
						document,
					);
					// Tiêu đề rỗng → BE 422; bỏ trống = giữ nguyên
					if (patch.title === "") delete patch.title;
					if ((value.vendor?.id ?? null) !== (document.vendor?.id ?? null))
						patch.vendor_id = value.vendor?.id ?? null;
					if ((value.issued_on || null) !== document.issued_on)
						patch.issued_on = value.issued_on || null;
					if ((value.expires_on || null) !== document.expires_on)
						patch.expires_on = value.expires_on || null;
					if (Object.keys(patch).length > 0)
						await update.mutateAsync({ documentId: document.id, input: patch });
					toast.add({ type: "success", title: "Đã cập nhật tài liệu" });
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
			title={document ? "Sửa thông tin tài liệu" : "Tải lên tài liệu"}
			description={
				document
					? `File: ${document.original_name}. Muốn thay file hãy tải lên bản mới.`
					: "Bản mới không xoá bản cũ; bản cũ được giữ trong lịch sử."
			}
			submitLabel={document ? "Lưu" : "Tải lên"}
			className="sm:max-w-2xl"
		>
			{!document && (
				<form.Field name="file">
					{(field) => {
						const file = field.state.value;
						return (
							<Field data-invalid={field.state.meta.errors.length > 0}>
								<FieldLabel htmlFor={field.name}>
									File<span className="text-destructive">*</span>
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
											Chọn file PDF, DOC hoặc DOCX (tối đa 20 MB)
										</span>
									)}
								</label>
								<input
									id={field.name}
									type="file"
									accept={[...ACCEPT, ".pdf", ".doc", ".docx"].join(",")}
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
												title: "Chỉ nhận PDF, DOC, DOCX",
											});
											return;
										}
										if (picked.size > MAX_BYTES) {
											toast.add({
												type: "error",
												title: "Tài liệu tối đa 20 MB",
											});
											return;
										}
										field.handleChange(picked);
										// Gợi ý tiêu đề từ tên file
										if (!form.getFieldValue("title"))
											form.setFieldValue(
												"title",
												picked.name.replace(/\.[^.]+$/, "").slice(0, 255),
											);
									}}
								/>
								<FieldError errors={toFieldErrors(field.state.meta.errors)} />
							</Field>
						);
					}}
				</form.Field>
			)}
			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="doc_type">
					{(field) => (
						<SelectFormField
							field={field}
							label="Loại tài liệu"
							required
							options={docTypeOptions}
						/>
					)}
				</form.Field>
				<form.Field name="version">
					{(field) => (
						<TextFormField
							field={field}
							label="Phiên bản"
							placeholder="VD: Rev.3"
							maxLength={50}
						/>
					)}
				</form.Field>
			</div>
			<form.Field name="title">
				{(field) => (
					<TextFormField
						field={field}
						label="Tiêu đề"
						description={document ? undefined : "Bỏ trống = dùng tên file."}
						maxLength={255}
					/>
				)}
			</form.Field>
			{canPickVendor && (
				<form.Field name="vendor">
					{(field) => (
						<Field>
							<FieldLabel htmlFor={field.name}>Nhà cung cấp</FieldLabel>
							<VendorCombobox
								id={field.name}
								value={field.state.value}
								onChange={field.handleChange}
								activeOnly={false}
								clearable
								placeholder="Không gắn NCC"
							/>
							<FieldDescription>
								Tài liệu do NCC cung cấp (MSDS, COA...). Bản hiện hành tính
								riêng cho từng NCC.
							</FieldDescription>
						</Field>
					)}
				</form.Field>
			)}
			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="issued_on">
					{(field) => (
						<TextFormField field={field} label="Ngày ban hành" type="date" />
					)}
				</form.Field>
				<form.Field name="expires_on">
					{(field) => (
						<TextFormField field={field} label="Ngày hết hạn" type="date" />
					)}
				</form.Field>
			</div>
			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Ghi chú"
						rows={2}
						maxLength={1000}
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
