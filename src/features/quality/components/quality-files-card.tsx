import { useForm } from "@tanstack/react-form";
import { type QueryKey, useQuery } from "@tanstack/react-query";
import { ExternalLinkIcon, FileIcon, UploadIcon } from "lucide-react";
import * as z from "zod";
import globalServices from "#/api/global";
import type { QualityDoc } from "#/api/quality-api";
import { FormDialog } from "#/components/common/form-dialog";
import { TextFormField } from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { toast } from "#/components/ui/toast";
import { EvidenceFileField } from "#/features/lots/components/evidence-file-field";
import { useDialogState } from "#/hooks/use-dialog-state";
import { openSignedUrl } from "#/lib/download";
import { applyServerErrors, getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, formatFileSize, userName } from "#/lib/format";
import { optionalTextSchema } from "#/lib/master-data";
import { useAttachQualityFile } from "../hooks";
import { qualityFilesQueryOptions } from "../queries";

export function QualityFilesCard({
	doc,
	id,
	canAttach,
	refreshes,
	description = "File đã đính kèm được giữ lại, không xoá được.",
}: {
	doc: QualityDoc;
	id: string;
	canAttach: boolean;
	refreshes?: QueryKey;
	description?: string;
}) {
	const files = useQuery(qualityFilesQueryOptions(doc, id));
	const dialog = useDialogState<never>();
	return (
		<Card>
			<CardHeader>
				<CardTitle>File đính kèm</CardTitle>
				<CardDescription>{description}</CardDescription>
			</CardHeader>
			<CardContent className="space-y-3">
				{files.error ? (
					<p className="text-sm text-destructive">
						{getErrorMessage(files.error)}
					</p>
				) : files.data?.length === 0 ? (
					<p className="text-sm text-muted-foreground">Chưa có file.</p>
				) : (
					files.data?.map((f) => (
						<div
							key={f.id}
							className="flex items-start gap-3 rounded-2xl border p-3"
						>
							<FileIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
							<div className="min-w-0 flex-1">
								<div
									className="truncate text-sm font-medium"
									title={f.file.original_name}
								>
									{f.file.original_name}
								</div>
								{f.notes && <div className="text-xs">{f.notes}</div>}
								<div className="text-xs text-muted-foreground">
									{formatFileSize(f.file.size)} · {userName(f.file.uploaded_by)}{" "}
									· {formatDateTime(f.file.uploaded_at)}
								</div>
							</div>
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label={`Xem ${f.file.original_name}`}
								title="Xem file"
								onClick={() =>
									openSignedUrl(() =>
										globalServices.qualityFile.download(doc, id, f.id),
									)
								}
							>
								<ExternalLinkIcon />
							</Button>
						</div>
					))
				)}
				{canAttach && (
					<Button variant="outline" size="sm" onClick={dialog.openCreate}>
						<UploadIcon />
						Đính kèm file
					</Button>
				)}
			</CardContent>
			<AttachDialog
				key={dialog.key}
				doc={doc}
				id={id}
				refreshes={refreshes}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
			/>
		</Card>
	);
}

const schema = z.object({
	notes: optionalTextSchema(500, "Ghi chú file"),
	file: z.custom<File | null>().refine((v) => !!v, "Vui lòng chọn file"),
});

function AttachDialog({
	doc,
	id,
	refreshes,
	open,
	onOpenChange,
}: {
	doc: QualityDoc;
	id: string;
	refreshes?: QueryKey;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const attach = useAttachQualityFile(doc, id, refreshes);
	const form = useForm({
		defaultValues: { notes: "", file: null as File | null },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			try {
				await attach.mutateAsync({
					file: value.file as File,
					notes: value.notes.trim() || null,
				});
				toast.add({ type: "success", title: "Đã đính kèm file" });
				onOpenChange(false);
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
			title="Đính kèm file"
			description="Kiểm tra đúng file trước khi lưu: file đã đính kèm không gỡ ra được."
			submitLabel="Đính kèm"
		>
			<form.Field name="file">
				{(field) => (
					<EvidenceFileField field={field} label="File" hint="Chọn file" />
				)}
			</form.Field>
			<form.Field name="notes">
				{(field) => (
					<TextFormField
						field={field}
						label="Ghi chú"
						placeholder="Vd: Phiếu kết quả của phòng kiểm nghiệm"
						maxLength={500}
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
